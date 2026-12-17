use std::io::Write;
use std::path::{Path, PathBuf};

use crate::Error;

const RESOURCES: &[(&str, &str)] = &[
    (
        "compose.yaml",
        include_str!("../../../resources/docker/compose.yaml"),
    ),
    (
        "Dockerfile",
        include_str!("../../../resources/docker/Dockerfile"),
    ),
    (
        ".env.example",
        include_str!("../../../resources/docker/.env.example"),
    ),
    (
        "initialize.sh",
        include_str!("../../../resources/docker/initialize.sh"),
    ),
    (
        "README.md",
        include_str!("../../../resources/docker/README.md"),
    ),
    (
        "sql/Course.sql",
        include_str!("../../../resources/sql/Course.sql"),
    ),
    (
        "sql/Retail.sql",
        include_str!("../../../resources/sql/Retail.sql"),
    ),
    (
        "sql/Performance.sql",
        include_str!("../../../resources/sql/Performance.sql"),
    ),
    (
        "sql/Architecture.sql",
        include_str!("../../../resources/sql/Architecture.sql"),
    ),
];

pub fn export(parent: &Path) -> Result<PathBuf, Error> {
    let target = parent.join("sqlatlas-lab");
    std::fs::create_dir(&target).map_err(|_| Error::Storage)?;
    let result = (|| {
        std::fs::create_dir(target.join("sql"))?;
        for (name, contents) in RESOURCES {
            std::fs::File::create_new(target.join(name))?.write_all(contents.as_bytes())?;
        }
        Ok::<_, std::io::Error>(())
    })();
    if result.is_err() {
        let _ = std::fs::remove_dir_all(&target);
        return Err(Error::Storage);
    }
    Ok(target)
}