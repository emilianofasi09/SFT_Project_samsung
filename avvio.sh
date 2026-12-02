# macOS / Linux — avvia un server locale per la piattaforma
# Uso:  ./avvio.sh
cd "$(dirname "$0")" || exit 1
PORT="${1:-5173}"
echo "SFT Operative Platform → http://localhost:$PORT"
python3 -m http.server "$PORT" --bind 127.0.0.1
