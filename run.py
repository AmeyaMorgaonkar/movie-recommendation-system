import uvicorn
import socket

def is_port_available(port: int, host: str = "127.0.0.1") -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex((host, port)) != 0

if __name__ == "__main__":
    host = "127.0.0.1"
    port = 8000

    # Auto-fallback to next available port if 8000 is busy
    if not is_port_available(port, host):
        for fallback_port in [8080, 8501, 5000, 3000]:
            if is_port_available(fallback_port, host):
                port = fallback_port
                break

    print(f"\n=======================================================")
    print(f"  CineMatch AI Server Starting on http://{host}:{port}")
    print(f"=======================================================\n")

    uvicorn.run("backend.main:app", host=host, port=port, reload=True)
