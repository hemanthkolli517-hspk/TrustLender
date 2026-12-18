import httpx
from .config import IPFS_SERVICE_URL, KUBO_RPC_URL


class IPFSClient:
    def get_status(self) -> dict:
        # Check Kubo daemon first if user installed it, otherwise use local Helia UnixFS service
        try:
            r = httpx.post(f"{KUBO_RPC_URL}/api/v0/id", timeout=1.5)
            if r.status_code == 200:
                data = r.json()
                return {
                    "connected": True,
                    "engine": "kubo-ipfs",
                    "peer_id": data.get("ID"),
                    "endpoint": KUBO_RPC_URL,
                }
        except Exception:
            pass

        try:
            r = httpx.get(f"{IPFS_SERVICE_URL}/health", timeout=2.5)
            if r.status_code == 200:
                data = r.json()
                return {
                    "connected": True,
                    "engine": data.get("engine", "helia-unixfs-local"),
                    "peer_id": data.get("peerId"),
                    "pinned_count": data.get("pinnedCount", 0),
                    "endpoint": IPFS_SERVICE_URL,
                }
        except Exception as exc:
            return {"connected": False, "error": str(exc)}

        return {"connected": False, "error": "No IPFS node reachable"}

    def add_file(self, filename: str, content: bytes, content_type: str) -> dict:
        # Try Kubo first if running
        try:
            kubo_res = httpx.post(
                f"{KUBO_RPC_URL}/api/v0/add?cid-version=1",
                files={"file": (filename, content, content_type)},
                timeout=3.0,
            )
            if kubo_res.status_code == 200:
                data = kubo_res.json()
                return {
                    "cid": data["Hash"],
                    "filename": filename,
                    "size": len(content),
                    "engine": "kubo-ipfs",
                }
        except Exception:
            pass

        # Use local Helia UnixFS IPFS node
        res = httpx.post(
            f"{IPFS_SERVICE_URL}/add",
            files={"file": (filename, content, content_type)},
            timeout=15.0,
        )
        res.raise_for_status()
        return res.json()

    def get_file(self, cid: str) -> tuple[bytes, str]:
        try:
            kubo_res = httpx.post(f"{KUBO_RPC_URL}/api/v0/cat?arg={cid}", timeout=3.0)
            if kubo_res.status_code == 200:
                return kubo_res.content, kubo_res.headers.get("content-type", "application/octet-stream")
        except Exception:
            pass

        res = httpx.get(f"{IPFS_SERVICE_URL}/cat/{cid}", timeout=15.0)
        res.raise_for_status()
        return res.content, res.headers.get("content-type", "application/octet-stream")


ipfs_client = IPFSClient()
