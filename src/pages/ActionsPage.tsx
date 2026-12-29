import type { Dispatch, SetStateAction } from "react";
import { ACTIONS_OVERLAY_URL, copyText } from "../lib/overlayLink";
import { deleteVideo, importVideo, isDesktop, testAction } from "../lib/tauriBridge";
import type { AppSettings, GiftAction } from "../types/app";

type Props = {
  settings: AppSettings;
  onChange: Dispatch<SetStateAction<AppSettings>>;
  onToast: (message: string) => void;
};

export default function ActionsPage({ settings, onChange, onToast }: Props) {
  async function addAction() {
    try {
      const video = await importVideo();
      if (!video) return;
      const action = {
        id: video.file,
        name: video.name,
        trigger: "coins" as const,
        amount: 100,
        file: video.file,
        volume: 1,
        thankYouMessage: "Thank you, {user}!",
      };
      onChange((current) => ({ ...current, actions: [...current.actions, action] }));
    } catch (error) {
      onToast("Could not add video: " + String(error));
    }
  }

  function update(id: string, patch: Partial<GiftAction>) {
    onChange((current) => ({
      ...current,
      actions: current.actions.map((action) => (action.id === id ? { ...action, ...patch } : action)),
    }));
  }

  function remove(action: GiftAction) {
    onChange((current) => ({ ...current, actions: current.actions.filter((item) => item.id !== action.id) }));
    void deleteVideo(action.file).catch(() => onToast("Action removed, but the video file was not deleted"));
  }

  return (
    <div className="page-stack">
      <section className="glass-card rolling-border settings-card" style={{ minHeight: 0 }}>
        <div className="card-kicker">LIVE ACTIONS OVERLAY</div>
        <div className="card-sub">
          Add this link as a second Browser Source. Each video plays on coins or on likes. A gift plays the video
          with the highest coin amount it reaches. A like video plays every time the stream passes that many likes.
        </div>
        <div className="btn-row">
          <button
            type="button"
            className="pill-btn primary"
            onClick={() => void copyText(ACTIONS_OVERLAY_URL)
              .then(() => onToast("Actions overlay link copied"))
              .catch(() => onToast("Could not copy the link"))}
          >
            Copy actions link
          </button>
          <button type="button" className="pill-btn" disabled={!isDesktop} onClick={() => void addAction()}>
            Add video (MP4 / WebM)
          </button>
        </div>
      </section>

      {settings.actions.map((action) => (
        <section key={action.id} className="glass-card settings-card" style={{ minHeight: 0 }}>
          <label className="field-label">NAME</label>
          <input
            className="glass-input"
            aria-label="Action name"
            value={action.name}
            onChange={(event) => update(action.id, { name: event.target.value })}
          />
          <label className="field-label">TRIGGER</label>
          <select
            className="glass-input"
            aria-label="Trigger"
            value={action.trigger ?? "coins"}
            onChange={(event) => update(action.id, { trigger: event.target.value as GiftAction["trigger"] })}
          >
            <option value="coins">Gift coins</option>
            <option value="likes">Likes</option>
          </select>
          <label className="field-label">{action.trigger === "likes" ? "EVERY X LIKES" : "MINIMUM COINS"}</label>
          <input
            className="glass-input"
            aria-label="Amount"
            type="number"
            min={1}
            value={action.amount || ""}
            onChange={(event) => update(action.id, { amount: Math.max(0, Math.floor(Number(event.target.value))) })}
          />
          <label className="field-label" htmlFor={`thank-you-${action.id}`}>THANK-YOU MESSAGE</label>
          <textarea
            id={`thank-you-${action.id}`}
            className="glass-input action-thank-you"
            aria-label="Thank-you message shown when a gift triggers this action"
            value={action.thankYouMessage ?? "Thank you, {user}!"}
            maxLength={180}
            rows={2}
            placeholder="Thank you, {user}!"
            onChange={(event) => update(action.id, { thankYouMessage: event.target.value })}
          />
          <div className="card-sub action-message-help">
            Shows on the action overlay. Use {"{user}"}, {"{gift}"}, or {"{coins}"}; leave blank to hide it.
          </div>
          <div className="slider-row">
            <span>Volume</span>
            <span className="tabular">{Math.round(action.volume * 100)}%</span>
          </div>
          <input
            aria-label="Volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={action.volume}
            onChange={(event) => update(action.id, { volume: Number(event.target.value) })}
          />
          <div className="btn-row">
            <button type="button" className="pill-btn" onClick={() => void testAction(action.id)}>
              Test in overlay
            </button>
            <button type="button" className="pill-btn" onClick={() => remove(action)}>
              Remove
            </button>
          </div>
        </section>
      ))}
    </div>
  );
}
