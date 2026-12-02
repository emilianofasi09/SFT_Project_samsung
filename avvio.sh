# macOS / Linux — avvia il server locale della piattaforma
# Uso:  ./avvio.sh  (porta opzionale: ./avvio.sh 8080)
cd "$(dirname "$0")" || exit 1
PORT="${1:-5173}"
echo "SFT Operative Platform → http://127.0.0.1:$PORT"
exec python3 server.py "$PORT"
