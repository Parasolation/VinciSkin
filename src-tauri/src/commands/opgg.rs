use std::io::Read;
use std::time::Duration;

use super::off_thread;
use crate::error::{AppError, IpcResult};

const MAX_PAGE_BYTES: u64 = 3 * 1024 * 1024;

/// The public Chinese OP.GG build page for a champion and ranked position.
#[tauri::command]
pub async fn get_opgg_draft_page(slug: String, lane: String) -> IpcResult<String> {
    off_thread(move || {
        if slug.is_empty()
            || slug.len() > 40
            || !slug
                .bytes()
                .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
            || !matches!(lane.as_str(), "top" | "jungle" | "mid" | "adc" | "support")
        {
            return Err(AppError::ValidationFailed(
                "invalid champion or position".into(),
            ));
        }

        let url = format!("https://op.gg/zh-cn/lol/champions/{slug}/build/{lane}?region=global&tier=emerald_plus&type=ranked");
        let client = reqwest::blocking::Client::builder()
            .user_agent(concat!("VinciSkin/", env!("CARGO_PKG_VERSION")))
            .timeout(Duration::from_secs(12))
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .map_err(|err| AppError::Other(err.to_string()))?;
        let response = client
            .get(url)
            .send()
            .and_then(reqwest::blocking::Response::error_for_status)
            .map_err(|err| AppError::Other(err.to_string()))?;

        let mut html = String::new();
        response
            .take(MAX_PAGE_BYTES + 1)
            .read_to_string(&mut html)
            .map_err(|err| AppError::Other(err.to_string()))?;
        if html.len() as u64 > MAX_PAGE_BYTES {
            return Err(AppError::Other("OP.GG page exceeds size limit".into()));
        }

        // The server-rendered guide precedes Next's duplicate hydration payload.
        if let Some(end) = html.find("<script>self.__next_f.push") {
            html.truncate(end);
        }

        Ok(html)
    })
    .await
}
