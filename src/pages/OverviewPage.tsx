import type { AppSettings, Gift, Palette } from "../types/app";
import { buildOverlayLink, copyText, OVERLAY_PREVIEW_URL } from "../lib/overlayLink";
import { isDesktop } from "../lib/tauriBridge";

type Props = {
  settings: AppSettings;
  gifts: Gift[];
  palette: Palette;
  onSettingsChange: (patch: Partial<AppSettings>) => void;
  onToast: (message: string) => void;
};

function TeamCard({ team, teamName, gifts, palette, animations, onTeamNameChange }: {
  team: "red" | "blue";
  teamName: string;
  gifts: Gift[];
  palette: Palette;
  animations: boolean;
  onTeamNameChange: (name: string) => void;
}) {
  const isRed = team === "red";
  const selected = gifts.filter((gift) => gift[team]).slice(0, 5);
  return (
    <section className="glass-card rolling-border team-card">
      <div className="card-kicker">{isRed ? "RED TEAM" : "BLUE TEAM"}</div>
      <label className="field-label team-name-label" htmlFor={team + "-team-name"}>OVERLAY TEAM LABEL</label>
      <input
        id={team + "-team-name"}
        className="glass-input team-name-input"
        value={teamName}
        maxLength={24}
        aria-label={(isRed ? "Red" : "Blue") + " team overlay label"}
        onChange={(event) => onTeamNameChange(event.target.value)}
      />
      <div className="card-sub">{isRed ? "GIFTS COUNT TOWARD TEAM 1" : "GIFTS COUNT TOWARD TEAM 2"}</div>
      <div className="team-count" style={{ color: isRed ? palette.red : palette.blue }}>
        {gifts.filter((gift) => gift[team]).length} selected gifts
      </div>
      <div className="gift-strip">
        {selected.map((gift, index) => (
          <div
            key={gift.file}
            className={"gift-mini " + (animations ? "gift-bob" : "")}
            style={{ animationDelay: (index * 0.18) + "s" }}
          >
            <img src={"/assets/gifts/" + gift.file} alt="" />
            <span>{gift.name}</span>
          </div>
        ))}
        {selected.length === 0 && <span className="muted">Choose gifts in the Gift library</span>}
      </div>
    </section>
  );
}

export default function OverviewPage({ settings, gifts, palette, onSettingsChange, onToast }: Props) {
  return (
    <div className="page-stack">
      <section className="glass-card rolling-border overlay-preview">
        <div className="card-heading-row">
          <div>
            <div className="card-kicker">OVERLAY PREVIEW</div>
            <div className="card-sub">Copy the TikFinity overlay link for OBS or TikTok LIVE Studio · server starts with this app</div>
          </div>
          <span className={"round-chip " + (settings.roundActive ? "running" : "")}>
            <i /> {settings.roundActive ? "ROUND ACTIVE" : "ROUND READY"}
          </span>
          <button
            type="button"
            className="pill-btn primary"
            onClick={() => {
              void copyText(buildOverlayLink(settings, gifts, palette))
                .then(() => onToast("Overlay link copied"))
                .catch(() => onToast("Could not copy overlay link"));
            }}
          >
            Copy overlay link
          </button>
        </div>
        {isDesktop ? (
          <iframe
            className="overlay-live-preview"
            title="Live TikFinity overlay preview"
            src={OVERLAY_PREVIEW_URL}
          />
        ) : (
          <div className="overlay-preview-placeholder">The live overlay preview appears in the desktop app.</div>
        )}
      </section>

      <div className="two-col">
        <TeamCard
          team="red"
          teamName={settings.redTeamName}
          gifts={gifts}
          palette={palette}
          animations={settings.animations}
          onTeamNameChange={(name) => onSettingsChange({ redTeamName: name })}
        />
        <TeamCard
          team="blue"
          teamName={settings.blueTeamName}
          gifts={gifts}
          palette={palette}
          animations={settings.animations}
          onTeamNameChange={(name) => onSettingsChange({ blueTeamName: name })}
        />
      </div>

      <div className="two-col">
        <section className="glass-card rolling-border quick-motion-card">
          <div className="card-kicker">OVERLAY MOTION</div>
          <div className="card-sub">Low-overhead animation controls</div>
          <label className="pill-toggle">
            <span>Animations</span>
            <input
              type="checkbox"
              checked={settings.animations}
              onChange={(event) => onSettingsChange({ animations: event.target.checked })}
            />
            <span className="pill-slider" />
          </label>
          <div className="slider-row">
            <span>Overlay scale</span>
            <span className="tabular">{settings.overlayScale.toFixed(1)}x</span>
          </div>
          <input
            aria-label="Overlay scale"
            type="range"
            min={0.7}
            max={2.2}
            step={0.1}
            value={settings.overlayScale}
            onChange={(event) => onSettingsChange({ overlayScale: Number(event.target.value) })}
          />
          <div className="slider-row">
            <span>Floating gift size</span>
            <span className="tabular">{settings.giftScale.toFixed(1)}x</span>
          </div>
          <input
            aria-label="Floating gift size"
            type="range"
            min={0.6}
            max={1.5}
            step={0.1}
            value={settings.giftScale}
            onChange={(event) => onSettingsChange({ giftScale: Number(event.target.value) })}
          />
        </section>

        <section className="glass-card rolling-border quick-round-card">
          <div className="card-kicker">ROUND CONTROL</div>
          <div className="card-sub">Global shortcuts update this state</div>
          <div className={"status-line " + (settings.roundActive ? "active" : "")}>
            <span className="status-dot" />
            {settings.roundActive ? "ROUND RUNNING" : "ROUND STOPPED"}
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="pill-btn primary"
              onClick={() => {
                onSettingsChange({ roundActive: true });
                onToast("Round started");
              }}
            >
              Start round <span>F9</span>
            </button>
            <button
              type="button"
              className="pill-btn"
              onClick={() => {
                onSettingsChange({ roundActive: false });
                onToast("Round ended");
              }}
            >
              End round <span>F10</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
