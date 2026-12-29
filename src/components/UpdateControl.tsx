import { useCallback, useEffect, useRef, useState } from "react";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";

export default function UpdateControl() {
  const updateRef = useRef<Update | null>(null);
  const mounted = useRef(true);
  const checkingRef = useRef(false);
  const downloaded = useRef(0);
  const contentLength = useRef(0);
  const [update, setUpdate] = useState<Update | null>(null);
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");

  const replaceUpdate = useCallback(async (next: Update | null) => {
    if (updateRef.current && updateRef.current !== next) {
      await updateRef.current.close().catch(() => {});
    }
    updateRef.current = next;
    if (mounted.current) setUpdate(next);
  }, []);

  const checkForUpdate = useCallback(async (showCurrentStatus: boolean) => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    setChecking(true);
    setStatus("Checking GitHub releases…");
    try {
      const next = await check({ timeout: 12000 });
      await replaceUpdate(next);
      if (next) {
        setStatus(`Version ${next.version} is ready to install`);
        setOpen(true);
      } else {
        setStatus("Team War is up to date");
        setOpen(showCurrentStatus);
      }
    } catch {
      setStatus("Could not check GitHub releases. Try again shortly.");
      setOpen(showCurrentStatus);
    } finally {
      checkingRef.current = false;
      setChecking(false);
    }
  }, [replaceUpdate]);

  useEffect(() => {
    mounted.current = true;
    void checkForUpdate(false);
    return () => {
      mounted.current = false;
      const current = updateRef.current;
      updateRef.current = null;
      if (current) void current.close().catch(() => {});
    };
  }, [checkForUpdate]);

  async function installUpdate() {
    const current = updateRef.current;
    if (!current || installing) return;
    setInstalling(true);
    setProgress(0);
    downloaded.current = 0;
    contentLength.current = 0;
    setStatus("Downloading update…");
    try {
      await current.downloadAndInstall((event) => {
        if (event.event === "Started") {
          contentLength.current = event.data.contentLength ?? 0;
          setStatus("Downloading update…");
        } else if (event.event === "Progress") {
          downloaded.current += event.data.chunkLength;
          if (contentLength.current) {
            setProgress(Math.min(99, Math.round((downloaded.current / contentLength.current) * 100)));
          }
        } else {
          setProgress(100);
          setStatus("Installing update…");
        }
      }, { restartAfterInstall: true });
      await relaunch();
    } catch {
      setStatus("Update could not be installed. Please try again.");
      setInstalling(false);
    }
  }

  return (
    <div className="update-control" data-tauri-drag-region="false">
      <button
        type="button"
        className={"update-check-btn " + (update ? "available" : "")}
        onClick={() => {
          if (update) setOpen((value) => !value);
          else void checkForUpdate(true);
        }}
        disabled={checking || installing}
        title={update ? `Install version ${update.version}` : "Check for updates"}
      >
        <span aria-hidden="true">↻</span>
        {checking ? "CHECKING" : update ? `UPDATE ${update.version}` : "CHECK UPDATES"}
      </button>
      {open && (
        <section className="update-popover" role="dialog" aria-label="Team War updates">
          <div className="update-popover-head">
            <strong>{update ? "Update available" : "Software updates"}</strong>
            <button
              type="button"
              className="update-dismiss"
              aria-label="Close update panel"
              onClick={() => setOpen(false)}
              disabled={installing}
            >
              ×
            </button>
          </div>
          <p className="update-message">{update ? `Team War Desktop ${update.version} is ready.` : status}</p>
          {update?.body && <p className="update-notes">{update.body}</p>}
          {installing && (
            <div className="update-progress" aria-label="Update download progress">
              <span style={{ width: `${progress}%` }} />
            </div>
          )}
          <div className="update-actions">
            {update ? (
              <button type="button" className="update-install-btn" onClick={() => void installUpdate()} disabled={installing}>
                {installing ? (progress ? `INSTALLING ${progress}%` : "PREPARING UPDATE") : "INSTALL UPDATE"}
              </button>
            ) : (
              <button type="button" className="update-install-btn" onClick={() => void checkForUpdate(true)} disabled={checking}>
                {checking ? "CHECKING…" : "CHECK AGAIN"}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
