import type { ReactNode } from "react";

/**
 * The app's own drawings: one Rajasthan school morning, in flat colour. Every part is a small function, so a class, a bus or a
 * home looks the same on the first page and inside each desk. All of it is decoration; words are always written beside it.
 */
export const INK = { sky: "#bfe3f7", sky2: "#e6f5fd", wall: "#f6b89c", wall2: "#e99a7d", trim: "#fff4e6", roof: "#b5493c", grass: "#8fcf86", grass2: "#6fb86d", road: "#6b7590", navy: "#22346f", yellow: "#f7b733", green: "#1f8a5b", red: "#d8465a", blue: "#3f74e8", wood: "#b87440", wood2: "#8f5527", paper: "#ffffff", skin: "#c98a5e", skin2: "#a96c43", hair: "#2a2230" };

export function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fff"><circle cx="16" cy="14" r="11" /><circle cx="32" cy="10" r="14" /><circle cx="48" cy="15" r="10" /><rect x="8" y="14" width="48" height="11" rx="5.5" /></g>;
}
export function Sun({ x, y, r = 20 }: { x: number; y: number; r?: number }) {
  return <g><circle cx={x} cy={y} r={r * 1.6} fill="#ffe08a" opacity="0.45" /><circle cx={x} cy={y} r={r} fill="#ffc83d" /></g>;
}
export function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-4 0L-2.5-34H2.5L4 0Z" fill={INK.wood2} /><circle cx="-13" cy="-42" r="15" fill="#3f9a57" /><circle cx="13" cy="-44" r="16" fill="#4bab63" /><circle cx="0" cy="-57" r="18" fill="#58ba6e" /></g>;
}
export function Kite({ x, y, s = 1, a = INK.red, b = "#ff8fa0", turn = -18 }: { x: number; y: number; s?: number; a?: string; b?: string; turn?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}><path d="M0 14C6 26-6 32 2 46" fill="none" stroke="#5b6b95" strokeWidth="1" /><path d="M0-14L-11 0L0 14Z" fill={a} /><path d="M0-14L11 0L0 14Z" fill={b} /></g>;
}

/** A child or a grown-up. Uniform, hair and a bag make the difference; faces stay simple. */
export function Person({ x, y, s = 1, top = INK.blue, legs = INK.navy, girl = false, bag = "", skin = INK.skin, tall = false, wave = false, sari = "" }: { x: number; y: number; s?: number; top?: string; legs?: string; girl?: boolean; bag?: string; skin?: string; tall?: boolean; wave?: boolean; sari?: string }) {
  const h = tall ? 1.28 : 1;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {sari ? <path d={`M-8 0L-7 ${-22 * h}H7L9 0Z`} fill={sari} /> : <><rect x="-5.5" y={-13 * h} width="4.6" height={13 * h} rx="1.6" fill={legs} /><rect x="0.9" y={-13 * h} width="4.6" height={13 * h} rx="1.6" fill={legs} /><rect x="-6.6" y="-2.6" width="6" height="2.8" rx="1.4" fill="#2a2230" /><rect x="0.6" y="-2.6" width="6" height="2.8" rx="1.4" fill="#2a2230" /></>}
      {bag ? <rect x="-10" y={-27 * h} width="7" height={13 * h} rx="3" fill={bag} /> : null}
      {girl && !sari ? <path d={`M-7 ${-9 * h}L-5 ${-17 * h}H5L7 ${-9 * h}Z`} fill={legs} /> : null}
      <path d={`M-7 ${-13 * h}V${-24 * h}Q-7 ${-29 * h} 0 ${-29 * h}Q7 ${-29 * h} 7 ${-24 * h}V${-13 * h}Z`} fill={top} />
      <path d={wave ? `M6 ${-26 * h}L13 ${-36 * h}` : `M6 ${-26 * h}L9 ${-15 * h}`} stroke={skin} strokeWidth="3.4" strokeLinecap="round" />
      <path d={`M-6 ${-26 * h}L-9 ${-15 * h}`} stroke={skin} strokeWidth="3.4" strokeLinecap="round" />
      <g transform={`translate(0 ${-36 * h})`}>
        {sari ? <><circle cx="6.5" cy="3.5" r="4.2" fill={INK.hair} /><path d="M-8 0Q-9.5 6-6 8.5M8 0Q9.5 6 6 8.5" stroke={INK.hair} strokeWidth="2.6" fill="none" strokeLinecap="round" /></> : null}
        {girl ? <path d="M-8 1Q-11 12-7 13L-5 6M8 1Q11 12 7 13L5 6" fill={INK.hair} stroke={INK.hair} strokeWidth="2" /> : null}
        <circle r="7.6" fill={skin} /><path d="M-7.8 0Q-8.6-9.4 0-9.4Q8.6-9.4 7.8 0Q5-5 0-5Q-5-5-7.8 0Z" fill={INK.hair} />
        {sari ? <circle cy="-2.6" r="0.95" fill="#c0273a" /> : null}<circle cx="-2.7" cy="1.4" r="0.9" fill="#2a2230" /><circle cx="2.7" cy="1.4" r="0.9" fill="#2a2230" /><path d="M-2 4.2Q0 5.8 2 4.2" fill="none" stroke="#2a2230" strokeWidth="0.8" strokeLinecap="round" />
      </g>
      {sari ? <path d={`M-7 ${-27 * h}Q4 ${-22 * h} 7 ${-13 * h}L4 ${-12 * h}Q-2 ${-19 * h}-7 ${-20 * h}Z`} fill="#fff" opacity="0.35" /> : null}
    </g>
  );
}

export function SchoolBus({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="0" y="-46" width="104" height="38" rx="7" fill={INK.yellow} /><path d="M98-30H112Q118-30 118-24V-8H98Z" fill={INK.yellow} />
      {[7, 28, 49, 70].map((at) => <rect key={at} x={at} y="-40" width="17" height="14" rx="3" fill="#dff1fb" />)}
      <rect x="91" y="-40" width="12" height="16" rx="3" fill="#dff1fb" />
      <circle cx="15.5" cy="-31" r="4" fill={INK.skin} /><path d="M11.4-31Q11.4-36 15.5-36T19.6-31Z" fill={INK.hair} /><circle cx="57.5" cy="-31" r="4" fill={INK.skin2} /><path d="M53.4-31Q53.4-36 57.5-36T61.6-31Z" fill={INK.hair} />
      <rect x="0" y="-21" width="118" height="4" fill={INK.navy} />
      {[22, 92].map((at) => <g key={at}><circle cx={at} cy="-7" r="9" fill="#2a2f45" /><circle cx={at} cy="-7" r="3.6" fill="#c9d2e4" /></g>)}
      <rect x="113" y="-16" width="5" height="4" rx="1" fill="#fff" />
    </g>
  );
}

export function House({ x, y, s = 1, children }: { x: number; y: number; s?: number; children?: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="0" y="-52" width="80" height="52" fill="#fbe3b5" /><path d="M-7-50L40-82L87-50Z" fill={INK.roof} />
      <rect x="10" y="-32" width="20" height="32" rx="2" fill="#4d7fd6" /><circle cx="26" cy="-15" r="1.4" fill="#fff" />
      <rect x="44" y="-38" width="25" height="20" rx="2" fill="#dff1fb" stroke={INK.wood2} strokeWidth="2" /><path d="M56.5-38V-18M44-28H69" stroke={INK.wood2} strokeWidth="1.6" />
      <path d="M8-42Q10-38 12-42Q14-38 16-42Q18-38 20-42Q22-38 24-42Q26-38 28-42Q30-38 32-42" fill="none" stroke={INK.yellow} strokeWidth="2" />
      {children}
    </g>
  );
}

const Desk = ({ x, y, w = 24 }: { x: number; y: number; w?: number }) => <g><rect x={x} y={y - 13} width={w} height="3.6" rx="1" fill={INK.wood} /><path d={`M${x + 3} ${y - 10}V${y}M${x + w - 3} ${y - 10}V${y}`} stroke={INK.wood2} strokeWidth="2" /></g>;
const Books = ({ x, y, n = 6, seed = 0 }: { x: number; y: number; n?: number; seed?: number }) => <g>{Array.from({ length: n }, (_, at) => { const h = 13 + ((at * 7 + seed * 5) % 5); return <rect key={at} x={x + at * 5} y={y - h} width="4.2" height={h} rx="0.6" fill={["#d8465a", "#3f74e8", "#1f8a5b", "#f7b733", "#8a5bd1", "#e07b39"][(at + seed) % 6]} />; })}</g>;

/** What stands in each room. Drawn in a box 104 wide and 100 high, floor at the bottom. */
export const ROOMS: Record<string, ReactNode> = {
  class: <><rect x="16" y="24" width="56" height="30" rx="2" fill="#1f5c46" stroke={INK.wood2} strokeWidth="3" /><path d="M23 35H40M23 42H34" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><circle cx="57" cy="39" r="7" fill="none" stroke="#ffe08a" strokeWidth="2" /><Person x={88} y={100} s={0.98} tall sari="#8a5bd1" top="#8a5bd1" /><Person x={20} y={96} s={0.72} top="#fff" bag={INK.red} /><Person x={50} y={96} s={0.72} top="#fff" girl /><Desk x={8} y={100} /><Desk x={38} y={100} /></>,
  exam: <><circle cx="84" cy="34" r="10" fill="#fff" stroke={INK.navy} strokeWidth="2.6" /><path d="M84 28V34L88 37" fill="none" stroke={INK.navy} strokeWidth="2" strokeLinecap="round" /><g transform="translate(16 24) rotate(-5)"><rect width="40" height="50" rx="2" fill="#fff" stroke="#c9d2e4" />{[0, 1, 2, 3].map((row) => [0, 1, 2, 3].map((col) => <circle key={`${row}${col}`} cx={11 + col * 7} cy={11 + row * 9} r="2.6" fill={col === [1, 3, 0, 2][row] ? INK.navy : "none"} stroke={INK.navy} strokeWidth="0.8" />))}</g><Person x={74} y={98} s={0.84} top="#fff" girl /><Desk x={54} y={100} w={42} /><path d="M50 78L62 66" stroke={INK.yellow} strokeWidth="4" strokeLinecap="round" /></>,
  play: <><path d="M8 24Q52 40 96 24" fill="none" stroke="#9aa6c6" />{[18, 34, 52, 70, 86].map((x, n) => <path key={x} d={`M${x - 5} ${27 + (n === 2 ? 4 : n % 4 ? 3 : 1)}h10l-5 9z`} fill={["#d8465a", "#f7b733", "#3f74e8", "#1f8a5b", "#8a5bd1"][n]} />)}{([["A", 12, 84, "#d8465a"], ["B", 29, 84, "#3f74e8"], ["अ", 20.5, 67, "#1f8a5b"]] as const).map(([letter, x, y, color]) => <g key={letter}><rect x={x} y={y} width="16" height="16" rx="2.5" fill={color} /><text x={x + 8} y={y + 12.2} textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#fff" fontFamily="Anek, sans-serif">{letter}</text></g>)}<Person x={62} y={100} s={0.78} top={INK.yellow} legs={INK.blue} wave /><Person x={86} y={100} s={0.74} top="#ff8fa0" legs={INK.red} girl /></>,
  office: <><rect x="10" y="22" width="24" height="26" rx="2" fill="#dff1fb" stroke={INK.wood2} strokeWidth="2" /><path d="M22 22V48" stroke={INK.wood2} strokeWidth="1.6" /><rect x="74" y="26" width="22" height="74" rx="2" fill="#8fa3cf" /><path d="M74 50H96M74 75H96M83 38H87M83 62H87M83 87H87" stroke="#5b6b95" strokeWidth="2" /><Person x={40} y={96} s={0.96} tall top="#fff" legs="#5b6b95" /><Desk x={12} y={100} w={56} /><rect x="48" y="70" width="19" height="13" rx="1.6" fill={INK.navy} /><rect x="50" y="72" width="15" height="9" fill="#9fd0f5" /><path d="M57 83V87" stroke={INK.navy} strokeWidth="2" /></>,
  fees: <><rect x="18" y="20" width="68" height="24" rx="4" fill={INK.green} /><text x="52" y="37.5" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff" fontFamily="Anek, sans-serif">₹</text><Person x={36} y={94} s={0.9} tall top="#e07b39" sari="#e07b39" /><rect x="10" y="70" width="58" height="30" rx="2" fill={INK.wood} /><rect x="10" y="68" width="58" height="5" rx="1" fill={INK.wood2} /><rect x="50" y="56" width="14" height="13" rx="1" fill="#fff" stroke="#c9d2e4" /><path d="M53 60H61M53 64H59" stroke="#8fa3cf" strokeWidth="1.4" /><Person x={86} y={100} s={0.94} tall top={INK.blue} legs="#5b6b95" /></>,
  library: <><rect x="8" y="22" width="58" height="76" rx="2" fill={INK.wood2} />{[42, 66, 90].map((y, n) => <g key={y}><rect x="12" y={y - 18} width="50" height="20" fill="#f7dcc0" /><Books x={14} y={y + 1} n={9} seed={n} /></g>)}<Person x={84} y={100} s={0.86} top={INK.green} girl /><g transform="translate(84 78)"><path d="M-10-4Q-5-7 0-4Q5-7 10-4V5Q5 2 0 5Q-5 2-10 5Z" fill="#fff" stroke={INK.navy} strokeWidth="1.2" /></g></>,
};

/** The whole school cut open, so every room can be seen and tapped. Rooms sit in a grid the page also uses for its buttons. */
export const PLAN = { w: 390, h: 432, rooms: [["class", 26, 100], ["exam", 142, 100], ["play", 258, 100], ["office", 26, 214], ["fees", 142, 214], ["library", 258, 214]] as [string, number, number][], roomW: 106, roomH: 104 };

export function SchoolPicture({ open, className = "" }: { open: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${PLAN.w} ${PLAN.h}`} className={className} aria-hidden>
      <path d="M0 292Q60 262 120 286T260 276T390 288V432H0Z" fill="#b9e2ac" />
      <Cloud x={20} y={22} s={0.8} /><Cloud x={300} y={8} s={0.9} /><Kite x={62} y={70} s={0.95} /><Kite x={352} y={62} s={0.8} a="#8a5bd1" b="#c5a8f2" turn={20} />
      <path d="M195 76V12" stroke="#8b93a8" strokeWidth="2.4" /><g><path d="M196 14Q208 10 220 14V20Q208 16 196 20Z" fill="#ff9a33" /><path d="M196 20Q208 16 220 20V26Q208 22 196 26Z" fill="#fff" /><path d="M196 26Q208 22 220 26V32Q208 28 196 32Z" fill="#138743" /><circle cx="208" cy="21.4" r="1.7" fill="none" stroke="#1a3a8f" strokeWidth="0.7" /></g>
      <path d="M150 88Q195 46 240 88Z" fill={INK.wall2} /><circle cx="195" cy="77" r="6" fill="#fff" />
      <rect x="12" y="84" width="366" height="12" rx="3" fill={INK.roof} /><rect x="18" y="94" width="354" height="230" fill={INK.wall} /><rect x="18" y="204" width="354" height="10" fill={INK.trim} /><rect x="12" y="318" width="366" height="8" rx="2" fill={INK.wall2} />
      {PLAN.rooms.map(([id, x, y]) => {
        const on = open === id;
        return (
          <g key={id} transform={`translate(${x} ${y})`}>
            <rect width={PLAN.roomW} height={PLAN.roomH} rx="4" fill={on ? "#fff3c4" : "#fdf6ee"} />
            <rect y={PLAN.roomH - 8} width={PLAN.roomW} height="8" fill={on ? "#f0c987" : "#ecd2b6"} />
            <g transform="translate(1 3.4)">{ROOMS[id]}</g>
            {on ? <rect x="1.5" y="1.5" width={PLAN.roomW - 3} height={PLAN.roomH - 3} rx="4" fill="none" stroke={INK.yellow} strokeWidth="4" /> : null}
          </g>
        );
      })}
      <rect y="326" width="390" height="106" fill={INK.grass} /><rect y="396" width="390" height="36" fill={INK.road} /><path d="M10 414H380" stroke="#fff" strokeWidth="3" strokeDasharray="20 16" />
      <House x={272} y={394} s={0.9}>{open === "home" ? <path d="M-9-50L40-84L89-50" fill="none" stroke={INK.yellow} strokeWidth="5" strokeLinecap="round" /> : null}</House>
      <Person x={258} y={398} s={0.86} tall sari="#d8465a" top="#d8465a" wave /><Tree x={372} y={394} s={0.72} />
      {open === "bus" ? <rect x="21" y="350" width="140" height="74" rx="14" fill="#fff3c4" stroke={INK.yellow} strokeWidth="4" /> : null}
      <SchoolBus x={30} y={416} s={1.05} />
      <Person x={184} y={392} s={0.72} top="#fff" bag={INK.red} /><Person x={206} y={392} s={0.72} top="#fff" girl bag={INK.blue} />
    </svg>
  );
}

export type SceneName = "school" | "student" | "teacher" | "home" | "office" | "bus" | "platform" | "play";

/** A wide strip for the top of a desk or a form, placed by its parent. The sky is left clear on the left for a greeting. */
export function Scene({ name, className = "" }: { name: SceneName; className?: string }) {
  const block = (x: number, s = 1) => (
    <g transform={`translate(${x} 142) scale(${s})`}>
      <path d="M74-98V-126" stroke="#8b93a8" strokeWidth="2" /><path d="M75-126H92V-121H75Z" fill="#ff9a33" /><path d="M75-121H92V-116H75Z" fill="#fff" /><path d="M75-116H92V-111H75Z" fill="#138743" />
      <path d="M46-84Q74-112 102-84Z" fill={INK.wall2} /><rect x="0" y="-84" width="148" height="84" fill={INK.wall} /><rect x="-4" y="-88" width="156" height="8" rx="2" fill={INK.roof} /><rect x="0" y="-44" width="148" height="4" fill={INK.trim} />
      {[8, 34, 102, 128].map((at) => <g key={at}><path d={`M${at}-52V-68Q${at + 6}-76 ${at + 12}-68V-52Z`} fill="#dff1fb" /><path d={`M${at}-10V-28Q${at + 6}-36 ${at + 12}-28V-10Z`} fill="#dff1fb" /></g>)}
      <path d="M58 0V-26Q74-42 90-26V0Z" fill={INK.wood2} /><path d="M74-34V0" stroke={INK.wall} strokeWidth="1.6" /><rect x="54" y="-62" width="40" height="12" rx="2" fill="#fff" /><path d="M60-56H88" stroke={INK.navy} strokeWidth="2.4" />
    </g>
  );
  const scenes: Record<SceneName, ReactNode> = {
    school: <><Cloud x={250} y={12} s={0.7} />{block(244, 0.98)}<Tree x={234} y={146} s={0.7} /><Person x={196} y={158} s={0.8} top="#fff" bag={INK.red} /><Person x={172} y={160} s={0.8} top="#fff" girl bag={INK.blue} wave /></>,
    student: <><Sun x={366} y={32} r={14} /><Cloud x={262} y={12} s={0.6} /><Kite x={322} y={44} s={1.15} turn={14} /><Kite x={286} y={66} s={0.8} a={INK.green} b="#a6e0bf" />{block(296, 0.62)}<Tree x={384} y={150} s={0.9} /><Person x={250} y={160} s={1.16} top="#fff" bag={INK.red} wave /><Person x={212} y={162} s={1.1} top="#fff" girl bag={INK.yellow} /></>,
    teacher: <><rect x="254" y="18" width="84" height="54" rx="4" fill="#1f5c46" stroke={INK.wood2} strokeWidth="5" /><path d="M266 36H292M266 48H284" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><path d="M302 58L314 34L326 58Z" fill="none" stroke="#ffe08a" strokeWidth="3" /><Person x={368} y={158} s={1.5} tall sari="#8a5bd1" top="#8a5bd1" wave />{[238, 288].map((x, n) => <g key={x}><Person x={x + 20} y={160} s={0.92} top="#fff" girl={n === 1} /><rect x={x} y="142" width="42" height="6" rx="2" fill={INK.wood} /><path d={`M${x + 5} 148V168M${x + 37} 148V168`} stroke={INK.wood2} strokeWidth="3" /></g>)}</>,
    home: <><Sun x={378} y={28} r={13} /><Cloud x={262} y={10} s={0.6} /><House x={268} y={150} s={1.3} /><Tree x={258} y={152} s={0.8} /><Person x={196} y={160} s={1.12} tall sari="#d8465a" top="#d8465a" /><Person x={224} y={162} s={0.9} top="#fff" bag={INK.blue} /></>,
    office: <><rect x="206" y="22" width="54" height="50" rx="3" fill="#dff1fb" stroke={INK.wood2} strokeWidth="4" /><path d="M233 22V72M206 47H260" stroke={INK.wood2} strokeWidth="3" /><rect x="340" y="28" width="44" height="116" rx="3" fill="#8fa3cf" /><path d="M340 66H384M340 104H384M358 46H366M358 84H366M358 122H366" stroke="#5b6b95" strokeWidth="3" /><Person x={296} y={152} s={1.42} tall top="#fff" legs="#5b6b95" /><rect x="216" y="112" width="112" height="8" rx="2" fill={INK.wood} /><path d="M224 120V162M320 120V162" stroke={INK.wood2} strokeWidth="6" /><rect x="228" y="86" width="36" height="24" rx="3" fill={INK.navy} /><rect x="232" y="90" width="28" height="16" fill="#9fd0f5" /><path d="M246 108V113" stroke={INK.navy} strokeWidth="4" /></>,
    bus: <><Cloud x={230} y={14} s={0.8} /><Tree x={384} y={142} s={0.9} /><SchoolBus x={206} y={160} s={1.3} /></>,
    play: <><path d="M196-4Q300 40 404-4" fill="none" stroke="#9aa6c6" strokeWidth="1.6" />{[222, 250, 279, 308, 337, 365].map((x, n) => <path key={x} d={`M${x - 9} ${[7, 13, 17, 17, 13, 7][n]}h18l-9 17z`} fill={["#d8465a", "#3f74e8", "#1f8a5b", "#8a5bd1", "#e07b39", "#d8465a"][n]} />)}{([["A", 226, 112, "#d8465a"], ["2", 262, 112, "#1f8a5b"], ["अ", 244, 76, "#3f74e8"]] as const).map(([letter, x, y, color]) => <g key={letter}><rect x={x} y={y} width="35" height="35" rx="6" fill={color} /><text x={x + 17.5} y={y + 26.5} textAnchor="middle" fontSize="25" fontWeight="800" fill="#fff" fontFamily="Anek, sans-serif">{letter}</text></g>)}<Person x={326} y={152} s={1.36} top={INK.yellow} legs={INK.blue} wave /><Person x={368} y={154} s={1.3} top="#ff8fa0" legs={INK.red} girl /></>,
    platform: <><Cloud x={226} y={14} s={0.7} />{block(208, 0.5)}{block(300, 0.64)}<Tree x={292} y={148} s={0.6} /><Tree x={396} y={150} s={0.7} /></>,
  };
  const room = name === "teacher" || name === "office" ? ["#fdebd6", "#ecc9a2"] : name === "play" ? ["#ffe9b3", "#f3c97a"] : null;
  const fill = { position: "absolute", inset: 0, width: "100%", height: "100%" } as const;
  return (
    <span aria-hidden className={`block overflow-hidden ${className}`} style={{ background: room ? room[0] : `linear-gradient(${INK.sky}, ${INK.sky2})` }}>
      <svg viewBox="0 0 400 170" preserveAspectRatio="none" style={fill}>
        {room ? <rect y="138" width="400" height="32" fill={room[1]} /> : <><path d="M0 120Q90 96 190 116T400 104V170H0Z" fill="#b9e2ac" /><path d="M0 142Q120 128 230 140T400 134V170H0Z" fill={INK.grass} /></>}
        {name === "bus" ? <><rect y="142" width="400" height="28" fill={INK.road} /><path d="M0 157H400" stroke="#fff" strokeWidth="2.4" strokeDasharray="14 12" /></> : null}
      </svg>
      <svg viewBox="0 0 400 170" style={{ position: "absolute", right: 0, bottom: 0, height: "100%", aspectRatio: "400 / 170", maxWidth: "none" }}>{scenes[name]}</svg>
    </span>
  );
}

export type Who = "school" | "teacher" | "parent" | "student" | "driver";
const faces: Record<Who, [string, ReactNode]> = {
  school: ["#d9e6ff", <Person key="p" x={24} y={88} s={1.5} tall top="#fff" legs="#5b6b95" />],
  teacher: ["#e9dcfb", <Person key="p" x={24} y={88} s={1.5} tall sari="#8a5bd1" top="#8a5bd1" />],
  parent: ["#ffdfe3", <Person key="p" x={24} y={88} s={1.5} tall sari="#d8465a" top="#d8465a" />],
  student: ["#ffeec2", <Person key="p" x={24} y={74} s={1.5} top="#fff" bag={INK.red} />],
  driver: ["#d5f0df", <g key="p"><Person x={24} y={88} s={1.5} tall top="#b98a4b" legs="#5b6b95" /><path d="M12 15Q13 4 24 4T36 15Z" fill="#8f6a35" /><path d="M11 14H37L40 17.5H11Z" fill="#6e4f24" /></g>],
};
/** One of the people in the school picture, seen close, for a button that opens that person's desk. */
export function Face({ who, className = "h-14 w-14" }: { who: Who; className?: string }) {
  const [ground, person] = faces[who];
  return <svg viewBox="0 0 48 48" className={`shrink-0 rounded-2xl ${className}`} style={{ background: ground }} aria-hidden>{person}</svg>;
}

/** A blank sheet and a pencil for a list with nothing in it yet. */
export function EmptyArt() {
  return <svg viewBox="0 0 96 60" className="mx-auto mb-2 h-16" aria-hidden><ellipse cx="48" cy="54" rx="34" ry="4" fill="var(--line)" /><g transform="rotate(-5 48 32)"><rect x="24" y="12" width="48" height="36" rx="4" fill="#fff" stroke="#9fb0dd" strokeWidth="2" /><path d="M32 22H58M32 29H64M32 36H50" stroke="#c9d6f2" strokeWidth="3" strokeLinecap="round" /></g><path d="M66 42L82 22L86 26L72 46L65 48Z" fill="#f7b733" stroke="#8a5a00" strokeWidth="1.2" /></svg>;
}
