use std::io::Read;
use std::time::Duration;

use super::off_thread;
use crate::error::{AppError, IpcResult};

const MAX_PAGE_BYTES: u64 = 3 * 1024 * 1024;

fn valid_slug(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 40
        && value.bytes().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
}

/// A public ranked guide or counter table, optionally filtered to a lane opponent.
#[tauri::command]
pub async fn get_opgg_draft_page(
    slug: String,
    lane: String,
    counters: Option<bool>,
    opponent: Option<String>,
) -> IpcResult<String> {
    off_thread(move || {
        if !valid_slug(&slug)
            || opponent.as_deref().is_some_and(|value| !valid_slug(value))
            || !matches!(lane.as_str(), "top" | "jungle" | "mid" | "adc" | "support")
        {
            return Err(AppError::ValidationFailed(
                "invalid champion or position".into(),
            ));
        }

        let page = if counters.unwrap_or(false) { "counters" } else { "build" };
        let mut url = format!("https://op.gg/zh-cn/lol/champions/{slug}/{page}/{lane}?region=global&tier=emerald_plus&type=ranked");
        if let Some(opponent) = opponent {
            url.push_str("&target_champion=");
            url.push_str(&opponent);
        }

        let mut html = fetch_page(url)?;
        if page == "counters" {
            if let Some(end) = html.find("<script>self.__next_f.push") {
                html.truncate(end);
            }
        }
        Ok(html)
    })
    .await
}

/// Public ARAM Mayhem tier list or champion build.
#[tauri::command]
pub async fn get_opgg_mayhem_page(slug: Option<String>, augments: Option<bool>) -> IpcResult<String> {
    off_thread(move || {
        let mut url = String::from("https://op.gg/zh-cn/lol/modes/aram-mayhem");
        if let Some(slug) = slug {
            if !valid_slug(&slug) {
                return Err(AppError::ValidationFailed("invalid champion".into()));
            }
            let section = if augments.unwrap_or(false) { "augments" } else { "build" };
            url.push_str(&format!("/{slug}/{section}"));
        }
        fetch_page(url)
    })
    .await
}

/// Fetch one table from the public AramHex national regular-rules snapshot.
#[tauri::command]
pub async fn get_cn_mayhem_table(table: String, patch: Option<String>, seq: Option<u32>) -> IpcResult<String> {
    off_thread(move || {
        let (revision, path) = if table == "latest" {
            (String::from("main"), String::from("latest.json"))
        } else {
            let patch = patch.unwrap_or_default();
            let valid_patch = patch.split_once('.').is_some_and(|(major, minor)| {
                [major, minor].iter().all(|s| !s.is_empty() && s.len() <= 3 && s.bytes().all(|c| c.is_ascii_digit()))
            });
            if !valid_patch || !matches!(table.as_str(), "heroes" | "augments" | "hero_augments") {
                return Err(AppError::ValidationFailed("invalid AramHex table".into()));
            }
            let seq = seq.filter(|n| *n > 0).ok_or_else(|| AppError::ValidationFailed("invalid AramHex revision".into()))?;
            (format!("data-v{seq}"), format!("patches/{patch}/normal/{table}.json"))
        };
        let mirror = format!("https://cdn.jsdelivr.net/gh/czgreat/aramhex-data@{revision}/{path}");
        fetch_page(mirror).or_else(|_| fetch_page(format!("https://raw.githubusercontent.com/czgreat/aramhex-data/{revision}/{path}")))
    })
    .await
}

/// Read the public Tencent augment catalog or one champion page from a Mayhem stats site.
#[tauri::command]
pub async fn get_mayhem_reference(source: String, slug: Option<String>, hero_id: Option<u32>) -> IpcResult<String> {
    off_thread(move || {
        let slug = slug.as_deref().unwrap_or_default();
        let url = match source.as_str() {
            "hexdata-ranks" => String::from("https://hexdata.com.cn/heroes"),
            "icons" => String::from("https://game.gtimg.cn/images/lol/act/img/js/kiwi/kiwi_augments.json"),
            "alun" if valid_slug(slug) => format!("https://alunhex.com/heroes/{slug}/"),
            "hexdata" if valid_slug(slug) => {
                let id = hero_id.filter(|id| *id > 0).ok_or_else(|| AppError::ValidationFailed("missing champion ID".into()))?;
                format!("https://hexdata.com.cn/hero/{id}-{slug}")
            }
            _ => return Err(AppError::ValidationFailed("invalid Mayhem source or champion".into())),
        };
        fetch_page(url)
    })
    .await
}

fn fetch_page(url: String) -> crate::error::AppResult<String> {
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

    Ok(html)
}
