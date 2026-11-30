"use client";
import { useState } from "react";
import ChatTab from "@/components/ChatTab";
import NflTab from "@/components/NflTab";
import CollegeTab from "@/components/CollegeTab";
import LibraryTab from "@/components/LibraryTab";

const TABS = [["chat", "Audible Chat"], ["nfl", "NFL Data"], ["cfb", "College Data"], ["lib", "Library"]] as const;

export default function Home() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("chat");
  const [libKey, setLibKey] = useState(0);
  return (
    <div className="app">
      <header className="top">
        <div className="logo">AUDI<span>BLE</span> 🏈</div>
        <div className="tag">NFL + college football intelligence</div>
        <nav className="tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</nav>
      </header>
      <div style={{ display: tab === "chat" ? "flex" : "none", flex: 1, flexDirection: "column" }}><ChatTab onSaved={() => setLibKey((k) => k + 1)} /></div>
      {tab === "nfl" && <NflTab />}
      {tab === "cfb" && <CollegeTab />}
      {tab === "lib" && <LibraryTab refreshKey={libKey} />}
    </div>
  );
}
