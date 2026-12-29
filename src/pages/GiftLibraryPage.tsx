import { useMemo, useState } from "react";
import type { Gift } from "../types/app";

type Props = {
  gifts: Gift[];
  onToggle: (file: string, team: "red" | "blue") => void;
};

export default function GiftLibraryPage({ gifts, onToggle }: Props) {
  const [activeTeam, setActiveTeam] = useState<"red" | "blue">("red");
  const [search, setSearch] = useState("");
  const filtered = useMemo(
    () => gifts.filter((gift) => gift.name.toLowerCase().includes(search.trim().toLowerCase())),
    [gifts, search],
  );

  return (
    <section className="glass-card rolling-border gift-library-card">
      <div className="library-toolbar">
        <div className="team-tabs" role="tablist" aria-label="Gift team">
          <button
            type="button"
            role="tab"
            aria-selected={activeTeam === "red"}
            className={"pill-btn team-tab red-tab " + (activeTeam === "red" ? "selected" : "")}
            onClick={() => setActiveTeam("red")}
          >
            RED TEAM
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTeam === "blue"}
            className={"pill-btn team-tab blue-tab " + (activeTeam === "blue" ? "selected" : "")}
            onClick={() => setActiveTeam("blue")}
          >
            BLUE TEAM
          </button>
        </div>
        <label className="search-box">
          <span aria-hidden="true">⌕</span>
          <input
            className="glass-input"
            placeholder="Search gifts..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      <div className="library-summary">
        <span>AVAILABLE GIFTS</span>
        <span>{filtered.length} shown · click a tile to assign</span>
      </div>
      <div className="gift-grid">
        {filtered.map((gift) => {
          const assigned = gift[activeTeam];
          return (
            <button
              key={gift.file}
              type="button"
              className={"gift-tile " + (assigned ? "assigned" : "")}
              aria-pressed={assigned}
              onClick={() => onToggle(gift.file, activeTeam)}
            >
              <span className="gift-icon-wrap">
                <img src={"/assets/gifts/" + gift.file} alt="" loading="lazy" />
              </span>
              <span className="gift-name">{gift.name}</span>
              {gift.coins !== undefined && <span className="gift-coins">{gift.coins.toLocaleString()} coins</span>}
              <span className="gift-state">{assigned ? "ASSIGNED · CLICK TO REMOVE" : "CLICK TO ASSIGN"}</span>
            </button>
          );
        })}
        {filtered.length === 0 && <div className="empty-state">No gifts match “{search}”.</div>}
      </div>
    </section>
  );
}
