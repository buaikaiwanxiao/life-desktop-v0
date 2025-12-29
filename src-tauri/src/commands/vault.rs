use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
use serde::{Deserialize, Serialize};
use argon2::{Argon2, PasswordHasher, PasswordVerifier};
use argon2::password_hash::{SaltString, PasswordHash};
use argon2::password_hash::rand_core::OsRng;
use base64::{engine::general_purpose, Engine as _};
use zeroize::Zeroize;

// Vault 全局状态
#[derive(Debug)]
pub struct VaultState {
    pub vault_path: Mutex<Option<String>>,
    pub key: Mutex<Option<Vec<u8>>>,
}

impl VaultState {
    pub fn new() -> Self {
        Self {
            vault_path: Mutex::new(None),
            key: Mutex::new(None),
        }
    }
}

// Vault 状态响应
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultStatus {
    pub has_vault_path: bool,
    pub vault_path: Option<String>,
    pub initialized: bool,
    pub unlocked: bool,
    pub meta_path: Option<String>,
    pub meta_exists: bool,
    pub inbox_exists: bool,
    pub snapshots_exists: bool,
    pub summaries_exists: bool,
    pub created_dirs: Option<Vec<String>>, // 初始化时创建的目录路径列表
}

// Vault meta.json 结构（MVP 最小 schema）
#[derive(Debug, Serialize, Deserialize)]
struct VaultMeta {
    version: u32,
    created_at: String, // ISO 8601 format
    vault_root: String, // 绝对路径
    dirs: VaultDirs,
    kdf: VaultKdf,
}

#[derive(Debug, Serialize, Deserialize)]
struct VaultDirs {
    inbox: String,
    snapshots: String,
    summaries: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct VaultKdf {
    algo: String,
    salt_b64: String,
    hash: String, // Argon2 PHC 字符串
}

const VAULT_CONFIG_DIR: &str = "life";
const VAULT_CONFIG_FILE: &str = "vault.json";
const VAULT_META_FILE: &str = "vault_meta.json"; // 统一使用 vault_meta.json

// 获取根目录的 vault_meta.json 路径
fn vault_meta_path(vault_root: &Path) -> PathBuf {
    vault_root.join(VAULT_META_FILE)
}

// 查找 meta 文件
fn find_vault_meta_path(vault_root: &Path) -> Option<PathBuf> {
    let meta_path = vault_meta_path(vault_root);
    if meta_path.exists() {
        return Some(meta_path);
    }
    None
}

// 获取 app_config_dir 下的 vault.json 路径
fn get_vault_config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let app_config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Failed to get app config dir: {}", e))?;
    
    let config_dir = app_config_dir.join(VAULT_CONFIG_DIR);
    fs::create_dir_all(&config_dir)
        .map_err(|e| format!("Failed to create config dir: {}", e))?;
    
    Ok(config_dir.join(VAULT_CONFIG_FILE))
}

// 保存 vault_path 到 app_config_dir/life/vault.json
fn save_vault_path(app: &AppHandle, vault_path: &str) -> Result<(), String> {
    let config_file = get_vault_config_path(app)?;
    let config = serde_json::json!({
        "vault_path": vault_path
    });
    fs::write(&config_file, serde_json::to_string_pretty(&config).unwrap())
        .map_err(|e| format!("Failed to write vault config: {}", e))?;
    Ok(())
}

// 从 app_config_dir/life/vault.json 读取 vault_path
pub fn load_vault_path(app: &AppHandle) -> Result<Option<String>, String> {
    let config_file = get_vault_config_path(app)?;
    if !config_file.exists() {
        return Ok(None);
    }
    
    let content = fs::read_to_string(&config_file)
        .map_err(|e| format!("Failed to read vault config: {}", e))?;
    
    let config: serde_json::Value = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse vault config: {}", e))?;
    
    Ok(config.get("vault_path").and_then(|v| v.as_str()).map(|s| s.to_string()))
}

// 派生密钥（用于对称加密）
fn derive_key(password: &str, salt: &[u8]) -> Result<Vec<u8>, String> {
    let argon2 = Argon2::default();
    let mut key = vec![0u8; 32]; // AES-256 需要 32 bytes
    
    argon2
        .hash_password_into(password.as_bytes(), salt, &mut key)
        .map_err(|e| format!("Failed to derive key: {}", e))?;
    
    Ok(key)
}

// 生成 Argon2 PasswordHash（用于 verifier）
fn hash_password_for_verifier(password: &str, salt_bytes: &[u8]) -> Result<String, String> {
    // 从 salt_bytes 生成 SaltString
    let salt = SaltString::encode_b64(salt_bytes)
        .map_err(|e| format!("Failed to encode salt: {}", e))?;
    
    // 使用 Argon2::default() 生成 password hash
    let password_hash = Argon2::default()
        .hash_password(password.as_bytes(), salt.as_salt())
        .map_err(|e| format!("Failed to hash password: {}", e))?;
    
    Ok(password_hash.to_string())
}

// 验证密码（使用 Argon2 PasswordHash）
fn verify_password(password: &str, password_hash_str: &str) -> Result<(), String> {
    let parsed_hash = PasswordHash::new(password_hash_str)
        .map_err(|e| format!("Failed to parse password hash: {}", e))?;
    
    Argon2::default()
        .verify_password(password.as_bytes(), &parsed_hash)
        .map_err(|_| "Invalid password".to_string())?;
    
    Ok(())
}

#[tauri::command]
pub fn vault_select_dir() -> Result<String, String> {
    let folder = rfd::FileDialog::new()
        .set_title("Select Vault Folder")
        .pick_folder()
        .ok_or("User cancelled folder selection".to_string())?;
    Ok(folder.to_string_lossy().to_string())
}

// 在父目录下找到可用的 LifeVault 子目录名（如果已存在则递增）
fn find_available_vault_dir(parent_dir: &Path) -> Result<PathBuf, String> {
    let base_name = "LifeVault";
    let mut vault_dir = parent_dir.join(base_name);
    let mut counter = 1;
    
    while vault_dir.exists() {
        counter += 1;
        vault_dir = parent_dir.join(format!("{}-{}", base_name, counter));
    }
    
    Ok(vault_dir)
}

#[tauri::command]
pub fn vault_init(
    app: AppHandle,
    selected_dir: String, // 用户选择的父目录
    password: String,
    state: State<'_, VaultState>,
) -> Result<VaultStatus, String> {
    let parent_path = Path::new(&selected_dir);
    
    // 检查父目录是否存在
    if !parent_path.exists() {
        return Err(format!("Parent directory does not exist: {}", selected_dir));
    }
    
    // 在父目录下找到可用的 LifeVault 子目录
    let vault_root = find_available_vault_dir(parent_path)
        .map_err(|e| format!("Failed to find available vault directory: {}", e))?;
    
    // 创建 vault_root 目录
    fs::create_dir_all(&vault_root)
        .map_err(|e| format!("Failed to create vault root directory {:?}: {}", vault_root, e))?;
    
    // 创建目录结构
    let inbox_dir = vault_root.join("INBOX");
    let snapshots_dir = vault_root.join("SNAPSHOTS");
    let summaries_dir = vault_root.join("SUMMARIES");
    
    let dirs = [&inbox_dir, &snapshots_dir, &summaries_dir];
    let mut created_dirs = Vec::new();
    
    for dir in &dirs {
        fs::create_dir_all(dir)
            .map_err(|e| format!("Failed to create directory {:?}: {}", dir, e))?;
        created_dirs.push(dir.to_string_lossy().to_string());
    }
    
    // 生成 Argon2 PHC 字符串
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();
    let phc_string = argon2
        .hash_password(password.as_bytes(), &salt)
        .map_err(|e| format!("Failed to hash password: {}", e))?
        .to_string();
    
    // SaltString 本身就是 base64 字符串，直接使用
    let salt_b64 = salt.as_str().to_string();
    
    // 从 salt_b64 解码得到 salt_bytes（用于 derive key）
    let salt_bytes = general_purpose::STANDARD
        .decode(salt_b64.as_bytes())
        .map_err(|e| format!("Failed to decode salt: {}", e))?;
    
    // 派生密钥（用于对称加密）
    let key = derive_key(&password, &salt_bytes)?;
    
    // 创建 meta.json（MVP 最小 schema）
    use chrono::Utc;
    let created_at = Utc::now().to_rfc3339();
    let vault_root_str = vault_root.to_string_lossy().to_string();
    
    let meta = VaultMeta {
        version: 1,
        created_at,
        vault_root: vault_root_str.clone(),
        dirs: VaultDirs {
            inbox: inbox_dir.to_string_lossy().to_string(),
            snapshots: snapshots_dir.to_string_lossy().to_string(),
            summaries: summaries_dir.to_string_lossy().to_string(),
        },
        kdf: VaultKdf {
            algo: "argon2id".to_string(),
            salt_b64: salt_b64.clone(),
            hash: phc_string,
        },
    };
    
    // 写入根目录的 vault_meta.json
    let meta_path = vault_meta_path(&vault_root);
    let meta_json = serde_json::to_string_pretty(&meta)
        .map_err(|e| format!("Failed to serialize vault_meta.json: {}", e))?;
    
    println!("[vault_init] Creating vault at: {:?}", vault_root);
    println!("[vault_init] Meta path: {:?}", meta_path);
    println!("[vault_init] Created dirs: {:?}", created_dirs);
    
    fs::write(&meta_path, meta_json)
        .map_err(|e| format!("Failed to write vault_meta.json at {:?}: {}", meta_path, e))?;
    
    println!("[vault_init] Successfully wrote vault_meta.json");
    
    // 保存 vault_path 到 app_config_dir/life/vault.json
    save_vault_path(&app, &vault_root_str)?;
    
    // 更新全局状态
    *state.vault_path.lock().unwrap() = Some(vault_root_str.clone());
    *state.key.lock().unwrap() = Some(key);
    
    // 返回状态
    let meta_path_str = meta_path.to_string_lossy().to_string();
    Ok(VaultStatus {
        has_vault_path: true,
        vault_path: Some(vault_root_str),
        initialized: true,
        unlocked: true,
        meta_path: Some(meta_path_str),
        meta_exists: true,
        inbox_exists: inbox_dir.exists(),
        snapshots_exists: snapshots_dir.exists(),
        summaries_exists: summaries_dir.exists(),
        created_dirs: Some(created_dirs),
    })
}

#[tauri::command]
pub fn vault_unlock(
    app: AppHandle,
    password: String,
    state: State<'_, VaultState>,
) -> Result<VaultStatus, String> {
    // 从配置文件读取 vault_path
    let vault_path = load_vault_path(&app)?
        .ok_or("Vault path not found. Please initialize vault first.")?;
    
    let vault_root = Path::new(&vault_path);
    
    // 查找 meta 文件（优先根目录，再 legacy）
    let meta_path = find_vault_meta_path(vault_root)
        .ok_or_else(|| "Vault not initialized (missing vault_meta.json / legacy meta.json)".to_string())?;
    
    // 读取 vault_meta.json
    let meta_content = fs::read_to_string(&meta_path)
        .map_err(|e| format!("Failed to read vault meta: {}", e))?;
    let meta: VaultMeta = serde_json::from_str(&meta_content)
        .map_err(|e| format!("Failed to parse vault_meta.json: {}", e))?;
    
    println!("[vault_unlock] Reading vault from: {:?}", meta_path);
    
    // 验证密码（使用 meta.kdf.hash，即 PHC 字符串）
    let parsed_hash = PasswordHash::new(&meta.kdf.hash)
        .map_err(|e| format!("Failed to parse password hash: {}", e))?;
    
    Argon2::default()
        .verify_password(password.as_bytes(), &parsed_hash)
        .map_err(|_| "Invalid password".to_string())?;
    
    println!("[vault_unlock] Password verified successfully");
    
    // 解码 salt 并派生密钥
    let salt_bytes = general_purpose::STANDARD
        .decode(&meta.kdf.salt_b64)
        .map_err(|e| format!("Failed to decode salt: {}", e))?;
    
    let key = derive_key(&password, &salt_bytes)?;
    println!("[vault_unlock] Key derived successfully");
    
    // 更新全局状态
    *state.vault_path.lock().unwrap() = Some(vault_path.clone());
    *state.key.lock().unwrap() = Some(key);
    
    // 返回状态
    let meta_path_str = meta_path.to_string_lossy().to_string();
    Ok(VaultStatus {
        has_vault_path: true,
        vault_path: Some(vault_path.clone()),
        initialized: true,
        unlocked: true,
        meta_path: Some(meta_path_str),
        meta_exists: true,
        inbox_exists: vault_root.join("INBOX").exists(),
        snapshots_exists: vault_root.join("SNAPSHOTS").exists(),
        summaries_exists: vault_root.join("SUMMARIES").exists(),
        created_dirs: None, // unlock 时不返回 created_dirs
    })
}

#[tauri::command]
pub fn vault_lock(state: State<'_, VaultState>) -> Result<VaultStatus, String> {
    let vault_path_guard = state.vault_path.lock().unwrap();
    let mut key_guard = state.key.lock().unwrap();
    
    let vault_path = vault_path_guard.clone();
    
    // 清空密钥
    if let Some(ref mut key) = *key_guard {
        key.zeroize();
    }
    *key_guard = None;
    
    // 返回状态
    let (meta_path, meta_exists, inbox_exists, snapshots_exists, summaries_exists) = if let Some(ref path) = vault_path {
        let vault_root = Path::new(path);
        let meta_path_buf = vault_meta_path(vault_root);
        (
            Some(meta_path_buf.to_string_lossy().to_string()),
            meta_path_buf.exists(),
            vault_root.join("INBOX").exists(),
            vault_root.join("SNAPSHOTS").exists(),
            vault_root.join("SUMMARIES").exists(),
        )
    } else {
        (None, false, false, false, false)
    };
    
    Ok(VaultStatus {
        has_vault_path: vault_path.is_some(),
        vault_path,
        initialized: true,
        unlocked: false,
        meta_path,
        meta_exists,
        inbox_exists,
        snapshots_exists,
        summaries_exists,
        created_dirs: None,
    })
}

#[tauri::command]
pub fn vault_status(
    app: AppHandle,
    state: State<'_, VaultState>,
) -> Result<VaultStatus, String> {
    let vault_path_guard = state.vault_path.lock().unwrap();
    let key_guard = state.key.lock().unwrap();
    
    // 如果内存中没有 vault_path，尝试从配置文件加载
    let vault_path = if let Some(ref path) = *vault_path_guard {
        Some(path.clone())
    } else {
        load_vault_path(&app).unwrap_or(None)
    };
    
    // 检查是否已初始化（检查根目录 vault_meta.json）
    let (initialized, meta_path, meta_exists, inbox_exists, snapshots_exists, summaries_exists) = if let Some(ref path) = vault_path {
        let vault_root = Path::new(path);
        let meta_path_buf = vault_meta_path(vault_root);
        let found_meta = find_vault_meta_path(vault_root);
        (
            found_meta.is_some(),
            Some(meta_path_buf.to_string_lossy().to_string()),
            meta_path_buf.exists(),
            vault_root.join("INBOX").exists(),
            vault_root.join("SNAPSHOTS").exists(),
            vault_root.join("SUMMARIES").exists(),
        )
    } else {
        (false, None, false, false, false, false)
    };
    
    let unlocked = key_guard.is_some();
    
    Ok(VaultStatus {
        has_vault_path: vault_path.is_some(),
        vault_path,
        initialized,
        unlocked,
        meta_path,
        meta_exists,
        inbox_exists,
        snapshots_exists,
        summaries_exists,
        created_dirs: None,
    })
}
