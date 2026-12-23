# Publicar una actualización de ABC

La app instalada tiene el botón **Inicio → Buscar actualizaciones**. Pregunta a GitHub si hay una versión más nueva que la instalada; si la hay, la descarga, comprueba su firma y la instala conservando los datos. Solo usa internet al apretar el botón.

## Una sola vez

- La llave de firma está en `C:\Users\Frank\.tauri\abc.key` (privada, sin contraseña) y fuera del repositorio. **Haga una copia en un lugar seguro**: si se pierde, nadie podrá actualizar con el botón y habrá que reinstalar a mano. Nunca se sube a git.
- La parte pública ya está en `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`). Si algún día se cambia la llave, las apps ya instaladas dejan de aceptar actualizaciones.
- Un equipo con una versión anterior al botón (la 1.0.0 original) debe instalar **una vez** a mano la primera versión que lo trae; de ahí en adelante se actualiza solo con el botón.

## Cada versión

1. Subir el número en los tres lugares: `package.json`, `src-tauri/Cargo.toml` y `src-tauri/tauri.conf.json` (ejemplo `1.1.0`). Debe ser mayor que el anterior.
2. Verificar (`cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`, `npm run lint`, `npm run typecheck`, `npm test`) y hacer commit.
3. Compilar firmado (PowerShell):

   ```powershell
   $env:TAURI_SIGNING_PRIVATE_KEY = "$HOME\.tauri\abc.key"
   $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
   npm run tauri build
   ```

   Salen en `src-tauri\target\release\bundle\nsis\`: `ABC_1.1.0_x64-setup.exe` y `ABC_1.1.0_x64-setup.exe.sig`.
4. Crear `latest.json` (cambie `$v` y las notas):

   ```powershell
   $v = '1.1.0'
   $sig = (Get-Content "src-tauri\target\release\bundle\nsis\ABC_${v}_x64-setup.exe.sig" -Raw).Trim()
   $json = @{
     version  = $v
     notes    = 'Qué cambió en esta versión'
     pub_date = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
     platforms = @{ 'windows-x86_64' = @{
       signature = $sig
       url = "https://github.com/Franchito23/ABC-Desktop/releases/download/v$v/ABC_${v}_x64-setup.exe"
     } }
   } | ConvertTo-Json -Depth 5
   [IO.File]::WriteAllText("$PWD\latest.json", $json)   # sin BOM
   ```
5. Publicar en GitHub, con la etiqueta `v1.1.0`. Debe ser una versión normal (no borrador ni "pre-release"), porque la app lee `releases/latest/download/latest.json`:

   ```powershell
   gh release create "v$v" "src-tauri\target\release\bundle\nsis\ABC_${v}_x64-setup.exe" `
     "src-tauri\target\release\bundle\nsis\ABC_${v}_x64-setup.exe.sig" latest.json `
     --title "ABC $v" --notes "Qué cambió en esta versión"
   ```
6. En un equipo con la versión anterior: Inicio → Buscar actualizaciones.

`latest.json` y los instaladores no se suben al repositorio, solo a la publicación (release).
