#!/usr/bin/env bash
cd "$(dirname "$0")"
PORT="${1:-8765}"
echo "🔥 炭火焼肉 匠 已啟動！"
echo "💻 電腦遊玩：http://localhost:${PORT}"
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "")
if [ -n "$IP" ]; then
  echo "📱 手機同 Wi-Fi 遊玩：http://${IP}:${PORT}"
fi
python3 -m http.server "$PORT" --bind 0.0.0.0
