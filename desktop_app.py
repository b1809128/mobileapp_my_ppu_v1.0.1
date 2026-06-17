import os
import sys
import threading
import webview
from app import app
from config import HOST, PORT
import socket

def start_server():
    """Start the Flask server in a separate thread."""
    # We turn off debug mode and use a custom host/port if necessary
    # Setting use_reloader=False is crucial to avoid running the app twice in a thread
    app.run(host=HOST, port=PORT, debug=False, use_reloader=False)

def get_local_ip():
    try:
        # Tạo socket để lấy IP LAN của máy
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


if __name__ == '__main__':
    # Start the Flask app in a daemon thread
    # Daemon thread will automatically close when the main thread exits
    server_thread = threading.Thread(target=start_server, daemon=True)
    server_thread.start()
    local_ip = get_local_ip()

    # Create the pywebview window pointing to the local Flask server
    window = webview.create_window(
        title=f'My PPU - Hệ thống quản lý học tập T05 V1.0.1 - {local_ip}',
        url=f'http://127.0.0.1:{PORT}',
        width=1200,
        height=800,
        resizable=True
    )
    
    # Start the webview loop
    webview.start(icon='static/image/t05.png')

#pyinstaller MyPPU.spec --clean