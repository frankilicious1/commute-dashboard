import { useState } from 'react';
// Real transit routes, made in working_code.qmd from the Foothill Transit and Metrolink GTFS schedules
import transitCsv from '../../app/area_transit.csv?raw';

type Mode = 'transit' | 'carpool' | 'bike' | 'walk';
type LeadOption = 'walk_bike' | 'bus' | 'metrolink' | 'carpool' | 'reinforce';
const modes: { id: Mode; icon: string }[] = [
  { id: 'transit', icon: 'bus' }, { id: 'carpool', icon: 'car' },
  { id: 'bike', icon: 'bike' }, { id: 'walk', icon: 'sun' },
];
type Area = {
  zip: string;
  name: string;
  miles: number;
  count: number;
  driveShare: number;
  alternativeShare?: number;
  lead_option: LeadOption;
  second_option?: string;  // listed first under "Other options" when set
  bike_min: number;
  lat: number;
  lng: number;
  label: number[];
  ring: number[][];
};
const areas = [
  { zip: '91711', name: 'Claremont', miles: 1, count: 156, driveShare: 30, alternativeShare: 50, lead_option: 'reinforce', bike_min: 6, lat: 34.0967, lng: -117.7198, label: [-117.716, 34.136], ring: [[-117.745, 34.095], [-117.745, 34.145], [-117.73, 34.165], [-117.695, 34.16], [-117.69, 34.12], [-117.70, 34.095]] },
  { zip: '91767', name: 'Pomona', miles: 2, count: 22, driveShare: 70, lead_option: 'walk_bike', bike_min: 12, lat: 34.075, lng: -117.738, label: [-117.754, 34.065], ring: [[-117.80, 34.035], [-117.80, 34.09], [-117.76, 34.095], [-117.70, 34.095], [-117.715, 34.04], [-117.75, 34.025]] },
  { zip: '91786', name: 'Upland', miles: 3, count: 29, driveShare: 50, lead_option: 'walk_bike', bike_min: 18, lat: 34.102, lng: -117.66, label: [-117.655, 34.108], ring: [[-117.69, 34.09], [-117.69, 34.125], [-117.65, 34.128], [-117.62, 34.115], [-117.62, 34.09]] },
  { zip: '91784', name: 'Upland', miles: 6, count: 13, driveShare: 80, lead_option: 'carpool', bike_min: 36, lat: 34.145, lng: -117.66, label: [-117.655, 34.16], ring: [[-117.69, 34.128], [-117.69, 34.18], [-117.65, 34.185], [-117.62, 34.16], [-117.62, 34.115]] },
  { zip: '91750', name: 'La Verne', miles: 6, count: 13, driveShare: 70, lead_option: 'bus', bike_min: 36, lat: 34.10, lng: -117.77, label: [-117.77, 34.12], ring: [[-117.80, 34.095], [-117.80, 34.14], [-117.78, 34.16], [-117.75, 34.155], [-117.745, 34.115], [-117.755, 34.095]] },
  { zip: '91701', name: 'Rancho Cucamonga', miles: 11, count: 12, driveShare: 80, lead_option: 'carpool', second_option: 'Metrolink from the nearby Rancho Cucamonga station', bike_min: 66, lat: 34.124, lng: -117.598, label: [-117.59, 34.13], ring: [[-117.62, 34.09], [-117.62, 34.16], [-117.585, 34.17], [-117.56, 34.145], [-117.565, 34.095]] },
] satisfies Area[];
// FY26 survey respondents who live 40+ miles away (one group, not mapped)
const longDistanceCount = 23;
// "Upland (91786)" when two areas share a town name, otherwise just the town name
function areaLabel(item: { name: string; zip: string }) {
  return areas.filter(other => other.name === item.name).length > 1 ? `${item.name} (${item.zip})` : item.name;
}

// one direct (no-transfer) route from a ZIP to campus, from ../app/area_transit.csv
type Route = { zip: string; agency: string; route_short_name: string; morning_trips: number; ride_min: number; ride_max: number; route_text: string };
// split one CSV line into fields, keeping commas inside "quoted text"
function splitCsvLine(line: string) {
  const fields: string[] = [];
  let current = '';
  let quoted = false;
  for (const char of line) {
    if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { fields.push(current); current = ''; }
    else current += char;
  }
  fields.push(current);
  return fields;
}
const routes: Route[] = transitCsv.trim().split(/\r?\n/).slice(1).map(line => {
  const [zip, agency, route_short_name, morning_trips, ride_min, ride_max, route_text] = splitCsvLine(line);
  return { zip, agency, route_short_name, morning_trips: Number(morning_trips), ride_min: Number(ride_min), ride_max: Number(ride_max), route_text };
});
// at most 3 buses (most morning trips first), plus Metrolink if it stops in the area
function routesFor(zip: string) {
  const buses = routes.filter(route => route.zip === zip && route.agency === 'Foothill Transit').sort((a, b) => b.morning_trips - a.morning_trips).slice(0, 3);
  const trains = routes.filter(route => route.zip === zip && route.agency === 'Metrolink');
  return [...buses, ...trains];
}
// every "How to sign up" / "Claim your $2/day" link goes here for now
const sustainabilityOfficeUrl = 'https://www.pomona.edu/administration/sustainability';
// Google Maps transit directions to campus (the person types their own address there)
const tripPlannerLink = 'https://www.google.com/maps/dir/?api=1&destination=Pomona+College,+Claremont,+CA&travelmode=transit';
const programs = [
  { icon: 'bike', amount: '$2 / day', title: 'Alternative commute incentive', tag: 'BIKE · WALK · CARPOOL · TRANSIT', description: 'Earn $2 for each eligible day you bike, walk, carpool, or take transit to campus.', color: '#e8edda' },
  { icon: 'bus', amount: 'Free rides', title: 'Foothill Transit Class Pass', tag: 'FOOTHILL TRANSIT', description: 'Ride Foothill Transit for free with the Class Pass. Your calculator assumes no Foothill fare.', color: '#fae7d2' },
  { icon: 'ticket', amount: 'Up to $100 / month', title: 'Metrolink reimbursement', tag: 'METROLINK', description: 'Get up to $100 per month back on eligible Metrolink spending. Reimbursement cannot exceed what you spend.', color: '#e5eaf5' },
];
const impact = [{ year: 'FY14', miles: 1.78, label: 'Baseline' }, { year: 'FY26', miles: 1.63, label: 'Current' }];
const goal = { year: '2030', miles: 1.24 };
const reduction = Math.round((impact[0].miles - impact[1].miles) / impact[0].miles * 100);
const progress = Math.round((impact[0].miles - impact[1].miles) / (impact[0].miles - goal.miles) * 100);
const button = 'min-h-11 rounded-xl px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#42634e] focus-visible:ring-offset-2';
function Icon({ name, className = '' }: { name: string; className?: string }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/></>,
    bus: <><rect x="4" y="3" width="16" height="16" rx="4"/><path d="M4 11h16M8 3v8M8 19v2m8-2v2M7 15h1m8 0h1"/></>,
    car: <><path d="m5 8 2-4h10l2 4 2 3v7H3v-7l2-3Zm-2 3h18M6 18v3m12-3v3M6 14h2m8 0h2"/></>,
    bike: <><circle cx="5.5" cy="16" r="4"/><circle cx="18.5" cy="16" r="4"/><path d="m5.5 16 5-9 8 9M5.5 16h8l-5-11H6m8-1h4l-2 4"/></>,
    leaf: <><path d="M20 3C9 2 2 7 5 15s17 5 15-12ZM4 21 16 8"/></>,
    gift: <><rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v8h14v-8M12 9v12M12 9C2 8 6 0 10 4l2 5c10-1 6-9 2-5l-2 5Z"/></>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></>,
    pin: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/></>,
    ticket: <><path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4V5Z"/><path d="M15 5v3m0 3v2m0 3v3"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`h-5 w-5 shrink-0 ${className}`}>{paths[name] || paths.leaf}</svg>;
}
function CampusArt() {
  return <svg viewBox="0 0 550 270" role="img" aria-label="Green bus traveling past mountains and the Claremont campus" className="h-full w-full">
    <circle cx="435" cy="52" r="31" fill="#efbb56"/>
    <path d="M0 205 106 74l67 69 64-93 132 145 61-72 120 98v49H0" fill="#cbd4bb"/>
    <path d="m0 225 155-107 100 110 76-101 158 123" fill="#b0c19f"/>
    <path d="M0 240q150-65 293-15t257-7v52H0" fill="#86a174"/>
    <path d="M439 220v-93h72v93m-80-93 44-27 44 27" fill="#e8bc85" stroke="#ca9b65" strokeWidth="3"/>
    <path d="M466 220v-35q10-20 20 0v35m-36-78h9v19h-9m40-19h9v19h-9" fill="#9f7954"/>
    <path d="m395 216 5-131m0 4q-28-31-47-10 25-7 47 10m0 0q20-40 43-18-25-3-43 18m0 0q0-47-26-38 21 13 26 38" stroke="#4f7356" fill="#4f7356" strokeWidth="4"/>
    <g transform="translate(87 126) rotate(-3)">
      <rect width="245" height="101" rx="20" fill="#f7efd5"/><path d="M0 58h245v23q0 20-20 20H20Q0 101 0 81Z" fill="#3d7059"/>
      {[15, 62, 109, 156].map(x => <rect key={x} x={x} y="13" width="38" height="36" rx="5" fill="#b7d0ca"/>)}
      <rect x="207" y="12" width="27" height="72" rx="3" fill="#b7d0ca"/>
      {[47, 195].map(x => <g key={x}><circle cx={x} cy="100" r="18" fill="#304e40"/><circle cx={x} cy="100" r="8" fill="#e9dfbd"/></g>)}
      <text x="24" y="80" fill="#fff8df" fontSize="14" fontFamily="sans-serif" letterSpacing="2">ONE SMALL SWITCH</text>
    </g>
  </svg>;
}
const mapColors = ['#d6ece8', '#a1d4ca', '#59a99e', '#28766f'];
function mapColor(share: number) {
  if (share <= 35) return mapColors[0];
  if (share <= 55) return mapColors[1];
  if (share <= 70) return mapColors[2];
  return mapColors[3];
}
const campusCoordinates = { lat: 34.0984, lng: -117.7116 };
function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const earthRadiusMiles = 3958.8;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const lat1 = radians(a.lat);
  const lat2 = radians(b.lat);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return earthRadiusMiles * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}
function commuteScenario(distance: number) {
  const driveMinutes = Math.max(6, Math.round(distance * 2.2 + 4));
  if (distance <= 3) return { lead: 'walk or bike', secondary: 'Foothill Transit', mode: 'bike' as Mode, optionLabel: 'Bike', optionMinutes: Math.max(6, Math.round(distance * 6)), driveMinutes };
  if (distance <= 10) return { lead: 'Foothill bus', secondary: 'carpool', mode: 'transit' as Mode, optionLabel: 'Foothill bus', optionMinutes: Math.round(distance * 4 + 10), driveMinutes };
  if (distance < 40) return { lead: 'Metrolink or Foothill bus', secondary: 'carpool', mode: 'transit' as Mode, optionLabel: 'Transit', optionMinutes: Math.round(distance * 3 + 20), driveMinutes };
  return { lead: 'Metrolink + carpool', secondary: 'carpool', mode: 'transit' as Mode, optionLabel: 'Metrolink', optionMinutes: Math.round(distance * 1.5 + 30), driveMinutes };
}
function worldPoint(lng: number, lat: number) {
  const sin = Math.sin(lat * Math.PI / 180);
  return [(lng + 180) / 360 * 1048576, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * 1048576];
}
const mapCenter = worldPoint(-117.69, 34.105);
const mapOrigin = [mapCenter[0] - 384, mapCenter[1] - 256];
function mapPoint(point: number[]) {
  const world = worldPoint(point[0], point[1]);
  return [world[0] - mapOrigin[0], world[1] - mapOrigin[1]];
}
function StreetTile({ x, y }: { x: number; y: number }) {
  const [failed, setFailed] = useState(false);
  return <div className="absolute" style={{ left: `${(x * 256 - mapOrigin[0]) / 768 * 100}%`, top: `${(y * 256 - mapOrigin[1]) / 512 * 100}%`, width: `${256 / 768 * 100}%`, height: '50%' }}>
    {failed ? <svg viewBox="0 0 256 256" aria-label="Street map tile unavailable" role="img" className="h-full w-full bg-[#f0f1ef]"><path d="M0 64h256M0 128h256M0 192h256M64 0v256M128 0v256M192 0v256" stroke="#d8dcd8" strokeWidth="2"/><text x="128" y="145" textAnchor="middle" fontSize="14" fill="#53645a">Map unavailable</text></svg> : <img src={`https://tile.openstreetmap.org/12/${x}/${y}.png`} alt="" onError={() => setFailed(true)} className="block h-full w-full max-w-none" />}
  </div>;
}
function AreaMap({ area }: { area: Area }) {
  const tiles = [];
  for (let x = Math.floor(mapOrigin[0] / 256); x <= Math.floor((mapOrigin[0] + 768) / 256); x++)
    for (let y = Math.floor(mapOrigin[1] / 256); y <= Math.floor((mapOrigin[1] + 512) / 256); y++)
      tiles.push({ x, y });
  const selected = area;
  const campus = mapPoint([-117.7116, 34.0984]);
  return <div className="min-w-0 overflow-hidden rounded-xl border border-[#d5ddd7] bg-[#f7f9f7]">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dce2dc] px-4 py-3">
      <h3 className="text-sm font-semibold">% of commute days driving alone</h3>
    </div>
    <div className="relative aspect-[3/2] overflow-hidden bg-[#eceeeb]">
      <div aria-hidden="true" className="absolute inset-0">{tiles.map(tile => <StreetTile key={`${tile.x}-${tile.y}`} {...tile}/>)}</div>
      <svg viewBox="0 0 768 512" role="img" aria-label={`Street map of home areas near Pomona. ${areaLabel(area)} selected, with about ${selected.driveShare}% of commute days driving alone.`} className="absolute inset-0 h-full w-full">
        {areas.map(item => {
          const label = mapPoint(item.label);
          return <g key={item.zip}>
            <polygon points={item.ring.map(point => mapPoint(point).join(',')).join(' ')} fill={mapColor(item.driveShare)} fillOpacity="0.58" stroke="#ffffff" strokeWidth="2"/>
            <text x={label[0]} y={label[1]} textAnchor="middle" fontSize="17" fontWeight="600" fill="#183e3a" stroke="#fff" strokeWidth="4" paintOrder="stroke">{areaLabel(item)}</text>
            {areaLabel(item) === item.name && <text x={label[0]} y={label[1] + 20} textAnchor="middle" fontSize="13" fill="#183e3a" stroke="#fff" strokeWidth="4" paintOrder="stroke">{item.zip}</text>}
            <text x={label[0]} y={label[1] + 39} textAnchor="middle" fontSize="15" fill="#183e3a" stroke="#fff" strokeWidth="4" paintOrder="stroke">{item.driveShare}%</text>
          </g>;
        })}
        <polygon points={selected.ring.map(point => mapPoint(point).join(',')).join(' ')} fill="none" stroke="#fff" strokeWidth="7"/>
        <polygon points={selected.ring.map(point => mapPoint(point).join(',')).join(' ')} fill="none" stroke="#174f49" strokeWidth="3"/>
        <g transform={`translate(${campus[0]},${campus[1]})`}>
          <path d="M0 3C-5-5-15-15-15-24a15 15 0 1 1 30 0C15-15 5-5 0 3Z" fill="#a56832" stroke="#fff" strokeWidth="3"/>
          <path d="m-8-23 8-6 8 6m-13 1v9h10v-9" stroke="#fff" fill="none" strokeWidth="2"/>
          <rect x="20" y="-26" width="156" height="32" rx="7" fill="#fffdf5" stroke="#d5dace"/>
          <text x="98" y="-5" textAnchor="middle" fontSize="17" fontWeight="600" fill="#654323">Pomona campus</text>
        </g>
      </svg>
      <span className="absolute right-3 top-3 rounded-lg border border-[#d7ded7] bg-white px-3 py-2 text-sm font-semibold">N ↑</span>
    </div>
    <div className="border-t border-[#dce2dc] p-4">
      <div className="grid grid-cols-4 gap-1">{mapColors.map((color, index) => <div key={color}><span className="block h-2.5 rounded-sm" style={{ backgroundColor: color }}/><span className="mt-1 block text-xs text-[#4d6257]">{['0–35%', '36–55%', '56–70%', '71–100%'][index]}</span></div>)}</div>
      <p className="mt-3 text-sm leading-6 text-[#526358]"><strong>{areaLabel(area)}: about {selected.driveShare}%.</strong> Dark outline = selected area.</p>
      <p className="mt-2 text-xs text-[#526358]">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline">OpenStreetMap contributors</a></p>
    </div>
  </div>;
}
function ImpactChart() {
  const y = (value: number) => 260 - value / 2 * 200;
  return <div className="space-y-5">
    <section className="grid gap-4 md:grid-cols-2">
      <div className="rounded-2xl border border-[#d8e1cc] bg-[#eaf0dd] p-6"><p className="text-xs font-semibold tracking-[1.4px] text-[#5d7050]">2030 DRIVE-ALONE GOAL</p><p className="mt-3 font-serif text-3xl leading-tight">30% fewer drive-alone miles from 2014 levels.</p></div>
      <div className="rounded-2xl border border-[#d8e1cc] bg-[#e4eeea] p-6"><p className="text-xs font-semibold tracking-[1.4px] text-[#44675d]">2030 EMISSIONS GOAL</p><p className="mt-3 font-serif text-4xl">Net zero</p><p className="mt-2 text-sm leading-6 text-[#50665f]">A 100% reduction in net commuting emissions.</p></div>
      <p className="text-xs leading-5 text-[#6a7565] md:col-span-2">Source: Pomona College 2026 Sustainability Annual Report</p>
    </section>
    <section className="rounded-2xl border border-[#e1e4d7] bg-[#fdfdf9] p-6">
      <div className="text-xs font-semibold tracking-[1.5px] text-[#637155]">ANNUAL DRIVE-ALONE MILES</div>
      <h2 className="mt-2 font-serif text-2xl">Progress toward the 2030 goal</h2>
      <div className="mt-5 overflow-x-auto">
        <svg viewBox="0 0 700 320" role="img" aria-label={`FY14 baseline 1.78 million annual drive-alone miles; FY26 1.63 million; 2030 goal 1.24 million. Down ${reduction} percent, ${progress} percent of the way to the goal.`} className="min-w-[480px] w-full">
          {[0, 0.5, 1, 1.5, 2].map(value => <g key={value}><line x1="65" x2="675" y1={y(value)} y2={y(value)} stroke="#e1e5d9"/><text x="52" y={y(value) + 5} textAnchor="end" fontSize="13" fill="#637155">{value}M</text></g>)}
          {impact.map((item, index) => <g key={item.year}><rect x={150 + index * 220} y={y(item.miles)} width="100" height={260 - y(item.miles)} rx="7" fill={index === 0 ? '#bbc7a8' : '#416747'}/><text x={200 + index * 220} y={y(item.miles) - 12} textAnchor="middle" fontSize="17" fontWeight="600" fill="#304b35">{item.miles.toFixed(2)}M</text><text x={200 + index * 220} y="286" textAnchor="middle" fontSize="15" fill="#304b35">{item.year} · {item.label}</text></g>)}
          <line x1="65" x2="675" y1={y(goal.miles)} y2={y(goal.miles)} stroke="#a26937" strokeWidth="2" strokeDasharray="7 6"/>
          <rect x="545" y={y(goal.miles) - 24} width="130" height="48" rx="6" fill="#fff5df"/>
          <text x="610" y={y(goal.miles) - 4} textAnchor="middle" fontSize="13" fill="#805126">2030 goal</text><text x="610" y={y(goal.miles) + 14} textAnchor="middle" fontSize="15" fontWeight="600" fill="#805126">{goal.miles.toFixed(2)}M miles</text>
        </svg>
      </div>
      <div className="rounded-xl bg-[#eaf0dd] p-4 text-sm font-medium">Down {reduction}% since 2014, about a quarter of the way to the goal.</div>
      <p className="mt-3 text-sm text-[#637155]">{progress}% of the required mileage reduction achieved. Replacing even one drive-alone day each week helps close the remaining gap.</p>
    </section>
  </div>;
}
function ZipCodeInput({ value, onChange, error }: { value: string; onChange: (value: string) => void; error: string }) {
  return <label className="block w-full max-w-sm text-base font-semibold">
    Where are you commuting from?
    <input aria-label="Commute origin ZIP code" aria-describedby="zip-help zip-error" aria-invalid={Boolean(error)} inputMode="numeric" autoComplete="postal-code" maxLength={12} placeholder="Enter ZIP code" value={value} onChange={event => onChange(event.target.value)} className={`mt-2 block min-h-12 w-full rounded-xl border bg-[#fffef7] px-4 text-base font-medium focus-visible:ring-2 focus-visible:ring-green-800 ${error ? 'border-[#a15d4a]' : 'border-[#aebd9d]'}`}/>
    <span id="zip-help" className="mt-2 block text-xs font-normal leading-5 text-[#63705d]">Used to find a nearby area with 10+ survey respondents. This tool does not store it.</span>
    {error && <span id="zip-error" role="alert" className="mt-2 block text-sm font-medium text-[#8b4939]">{error}</span>}
  </label>;
}
export default function App() {
  const [page, setPage] = useState('My commute');
  const [commuteStep, setCommuteStep] = useState<'start' | 'results'>('start');
  const [mode, setMode] = useState<Mode>('bike');
  const [selectedAreaZip, setSelectedAreaZip] = useState('91711');
  const [zipCode, setZipCode] = useState('');
  const [zipError, setZipError] = useState('');
  const [submittedZip, setSubmittedZip] = useState('');
  const [resultType, setResultType] = useState<'area' | 'grouped' | 'noArea' | 'longDistance'>('area');
  const [resultDistance, setResultDistance] = useState(areas[0].miles);
  const [isCheckingZip, setIsCheckingZip] = useState(false);
  const [miles, setMiles] = useState<number | ''>(areas[0].miles);
  const [days, setDays] = useState(1);
  const [rail, setRail] = useState(false);
  const area = areas.find(item => item.zip === selectedAreaZip) || null;
  const distance = miles === '' ? 0 : miles;
  const scenarioDistance = miles === '' ? (resultType === 'noArea' ? 0 : resultDistance) : miles;
  const scenario = scenarioDistance > 0 ? commuteScenario(scenarioDistance) : null;
  const commuteDaysPerMonth = 20;
  const trips = commuteDaysPerMonth * days / 5;
  const gas = distance * 2 * trips / 25 * 5.39 * (mode === 'carpool' ? 0.5 : 1);
  const incentive = trips * 2;
  // monthly value = gas saved + $2/day only (Metrolink reimbursement is not counted as savings)
  const savings = Math.round(gas + incentive);
  const annualValue = savings * 12;
  const lead_option: LeadOption = area?.lead_option ?? (resultType === 'longDistance' ? 'metrolink' : 'carpool');
  // real direct routes for this area (empty if there's no direct bus or train)
  const areaRoutes = area ? routesFor(area.zip) : [];
  const busNumbers = areaRoutes.filter(route => route.agency === 'Foothill Transit').map(route => route.route_short_name);
  const trainRoute = areaRoutes.find(route => route.agency === 'Metrolink');
  // share of the area's commute days by walking, biking, transit, or carpool;
  // only shown when it's 30% or more, so it never reads as "almost nobody does this"
  const neighborShare = area?.alternativeShare;
  const showNeighborShare = neighborShare !== undefined && neighborShare >= 30;
  // One template consumes these fields: {area}, {zip}, {miles}, {coworkers}, {drive_min},
  // {bike_min}, {bus_routes}.
  const templateData = {
    lead_option,
    area: area ? areaLabel(area) : 'your area',
    zip: submittedZip,
    miles: scenarioDistance || '',
    coworkers: resultType === 'longDistance' ? longDistanceCount : area?.count ?? 0,
    drive_min: scenario?.driveMinutes ?? 0,
    bike_min: area?.bike_min ?? Math.max(6, Math.round(scenarioDistance * 6)),
    // e.g. "Foothill bus 188, 492, or 480"
    bus_routes: busNumbers.length > 0
      ? `Foothill bus ${busNumbers.length === 1 ? busNumbers[0] : `${busNumbers.slice(0, -1).join(', ')}, or ${busNumbers[busNumbers.length - 1]}`}`
      : 'a Foothill Transit bus',
  };
  const variant = {
    walk_bike: {
      icon: 'bike',
      title: `Bike from ${templateData.area}`,
      comparison: `About ${templateData.bike_min} min by bike (approximate) — about as fast as driving, no parking.`,
      steps: [`Choose a comfortable bike route for the ${templateData.miles}-mile trip.`, `Ride about ${templateData.bike_min} minutes (approximate) to campus.`, 'Lock up at a campus bike rack.'],
      tip: 'Try the route once when you are not rushed. Check heat, lighting, and the return trip.',
    },
    bus: {
      icon: 'bus',
      title: `Take the bus from ${templateData.area}`,
      comparison: `Skip parking and ride free with the Foothill Transit Class Pass.`,
      steps: ['Walk to the nearest stop.', `Take ${templateData.bus_routes} toward campus.`, 'Get off near campus and walk to your building.'],
      tip: 'Set up your Class Pass before your first trip, and check the live schedule before leaving.',
    },
    metrolink: {
      icon: 'ticket',
      title: `Take Metrolink from ${templateData.area}`,
      comparison: 'Metrolink fare covered up to $100/month, with time to read or rest.',
      steps: ['Get to the nearest Metrolink station.', `Take the ${trainRoute ? trainRoute.route_short_name : 'Metrolink train'} toward Claremont station.`, 'Walk from Claremont station to campus.'],
      tip: 'Check the return schedule first and submit eligible fare for up to $100 per month in reimbursement.',
    },
    carpool: {
      icon: 'car',
      title: `Carpool from ${templateData.area}`,
      comparison: 'No direct bus or train from here. Share the drive, cost, and parking.',
      steps: ['Find a coworker who lives near you.', 'Agree on one trial day and a convenient meeting place.', 'Confirm the return time and a backup plan.'],
      tip: 'Start with one day. Take turns driving or split gas in whatever way feels fair.',
    },
    reinforce: {
      icon: 'leaf',
      title: `Keep up your alternative commute from ${templateData.area}`,
      comparison: 'You may already qualify for $2/day on the days you walk, bike, carpool, or take transit.',
      steps: ['Choose the option you already use most often.', 'Log the eligible commute day.', 'Claim your $2/day.'],
      tip: 'You may already qualify. Confirm the current claim process with the Sustainability Office.',
    },
  }[lead_option];
  const defaultOtherOptions = lead_option === 'walk_bike'
    ? [{ icon: 'bus', title: 'Foothill Transit' }, { icon: 'car', title: 'Carpool' }]
    : lead_option === 'bus'
      ? [{ icon: 'bike', title: 'Bike' }, { icon: 'car', title: 'Carpool' }]
      : lead_option === 'metrolink'
        ? [{ icon: 'car', title: 'Carpool' }, { icon: 'bus', title: 'Foothill Transit' }]
        : [{ icon: 'bus', title: 'Foothill Transit' }, { icon: 'bike', title: 'Walk or bike' }];
  // an area's second_option (e.g. Metrolink for Rancho Cucamonga) goes first, keeping 2 cards
  const otherOptions = area?.second_option
    ? [{ icon: 'ticket', title: area.second_option }, ...defaultOtherOptions].slice(0, 2)
    : defaultOtherOptions;
  function applyAreaResult(nextArea: Area, type: 'area' | 'grouped', normalizedZip: string) {
    const nextScenario = commuteScenario(nextArea.miles);
    setSelectedAreaZip(nextArea.zip);
    setSubmittedZip(normalizedZip);
    setResultType(type);
    setResultDistance(nextArea.miles);
    setMiles(nextArea.miles);
    // start the calculator on the area's lead option
    setMode(nextArea.lead_option === 'carpool' ? 'carpool' : nextScenario.mode);
    setRail(nextArea.miles > 10);
    setDays(1);
    setZipError('');
    setCommuteStep('results');
  }
  async function findCommuteOptions(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const digits = zipCode.replace(/\D/g, '');
    if (!zipCode.trim()) {
      setZipError('Enter your 5-digit ZIP code.');
      return;
    }
    if (digits.length < 5) {
      setZipError("We couldn't find that ZIP. Check the 5 digits.");
      return;
    }
    const normalizedZip = digits.slice(0, 5);
    setZipCode(normalizedZip);
    const exactArea = areas.find(item => item.zip === normalizedZip);
    if (exactArea) {
      applyAreaResult(exactArea, 'area', normalizedZip);
      return;
    }
    setIsCheckingZip(true);
    try {
      const response = await fetch(`https://api.zippopotam.us/us/${normalizedZip}`);
      if (!response.ok) throw new Error('ZIP not found');
      const data = await response.json() as { places?: Array<{ latitude: string; longitude: string }> };
      const place = data.places?.[0];
      if (!place) throw new Error('ZIP not found');
      const coordinates = { lat: Number(place.latitude), lng: Number(place.longitude) };
      const campusDistance = milesBetween(coordinates, campusCoordinates);
      const nearest = areas.map(item => ({ area: item, distance: milesBetween(coordinates, item) })).sort((a, b) => a.distance - b.distance)[0];
      if (campusDistance >= 40) {
        setSelectedAreaZip('');
        setSubmittedZip(normalizedZip);
        setResultType('longDistance');
        setResultDistance(campusDistance);
        setMiles('');
        setMode('transit');
        setRail(true);
        setDays(1);
        setZipError('');
        setCommuteStep('results');
      } else if (nearest.distance <= 10) {
        applyAreaResult(nearest.area, 'grouped', normalizedZip);
      } else {
        setSelectedAreaZip('');
        setSubmittedZip(normalizedZip);
        setResultType('noArea');
        setResultDistance(campusDistance);
        setMiles('');
        setMode('bike');
        setRail(false);
        setDays(1);
        setZipError('');
        setCommuteStep('results');
      }
    } catch {
      setZipError("We couldn't find that ZIP. Check the 5 digits.");
    } finally {
      setIsCheckingZip(false);
    }
  }
  function navigate(next: string) {
    setPage(next);
    if (next === 'My commute') setCommuteStep('start');
  }
  function updateMiles(value: string) {
    if (value === '') {
      setMiles('');
      return;
    }
    const nextMiles = Math.max(1, Math.min(100, Number(value)));
    const nextScenario = commuteScenario(nextMiles);
    setMiles(nextMiles);
    setMode(nextScenario.mode);
    setRail(nextMiles > 10);
  }
  function tryOneDay() {
    setDays(1);
    const calculator = document.getElementById('commute-calculator') as HTMLDetailsElement | null;
    if (calculator) calculator.open = true;
    calculator?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  const navigation = [
    { label: 'Our impact', target: 'Our impact', icon: 'leaf' },
    { label: 'About the data', target: 'About the data', icon: 'info' },
    { label: 'Plan my commute', target: 'My commute', icon: 'pin' },
  ];
  const titles: Record<string, string> = { 'My commute': 'Your commute to Pomona.', 'Our impact': 'Fewer drive-alone miles.', 'About the data': 'About the data.' };
  const descriptions: Record<string, string> = {
    'My commute': 'Compare routes, estimate savings, and see the incentives available to you.',
    'Our impact': 'Annual drive-alone mileage and progress toward the 2030 goal.',
    'About the data': 'Sources, assumptions, and limitations behind this student project.',
  };
  return <div className="min-h-screen overflow-x-hidden bg-[#f8f8f2] font-sans text-[#273d32]">
    <header className="sticky top-0 z-30 border-b border-[#dce2d5] bg-[#f5f6ed]/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-3 md:px-8 lg:px-9">
        <a href="#" onClick={e => { e.preventDefault(); navigate('My commute'); }} aria-label="Getting to Pomona home" className="flex min-h-12 shrink-0 items-center gap-3.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#42634e]">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2c513d] text-[#f3f1d4] shadow-sm"><Icon name="leaf"/></span>
          <span className="leading-none">
            <span className="block text-[10px] font-bold tracking-[2px] text-[#66755f]">GETTING TO</span>
            <span className="mt-1 block font-serif text-[25px] font-semibold tracking-[-0.7px] text-[#284535]">Pomona</span>
          </span>
        </a>
        <nav aria-label="Main navigation" className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">{navigation.map(item => {
          const active = page === item.target;
          const primary = item.target === 'My commute';
          return <button key={item.label} onClick={() => navigate(item.target)} aria-current={active ? 'page' : undefined} className={`flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#42634e] focus-visible:ring-offset-2 ${primary ? 'bg-[#31523c] text-white hover:bg-[#203c2b]' : active ? 'bg-[#dfe7cf] text-[#294c35]' : 'text-[#5d6958] hover:bg-[#e7ebdf]'}`}><Icon name={item.icon} className="!h-4 !w-4"/>{item.label}</button>;
        })}</nav>
      </div>
    </header>
    <div>
      <main className="mx-auto max-w-[1440px] p-5 md:p-8 lg:px-9">
        {page !== 'My commute' && <div className="mb-6"><h1 className="font-serif text-3xl tracking-[-1px] md:text-[37px]">{titles[page]}</h1><p className="mt-2 text-sm text-[#65705f]">{descriptions[page]}</p></div>}
        {page === 'My commute' && commuteStep === 'start' && <section className="relative overflow-hidden rounded-[26px] border border-[#d4ddc4] bg-[#e9eedc] p-5 shadow-[0_18px_45px_rgba(52,75,57,0.08)] md:p-8 lg:p-10">
          <div aria-hidden="true" className="pointer-events-none absolute right-5 top-4 hidden h-28 w-52 opacity-75 md:block lg:right-8 lg:top-6 lg:h-32 lg:w-60"><CampusArt/></div>
          <span className="relative z-10 inline-flex items-center gap-2 rounded-full bg-[#fffdf1] px-3 py-2 text-xs font-semibold text-[#52644d]"><Icon name="leaf" className="!h-4 !w-4"/>Start with one day a week</span>
          <h1 className="relative z-10 mt-4 max-w-[850px] font-serif text-[32px] leading-[1.08] tracking-[-1.2px] sm:text-[38px] md:pr-48 lg:text-[42px]">Pomona pays you $2 a day <span className="lg:block">to leave your car at home.</span></h1>
          <p className="relative z-10 mt-3 max-w-2xl text-sm font-semibold leading-6 text-[#3f5e49] sm:text-base md:pr-32">Eligible faculty and staff can earn $2 for each qualifying bike, walk, carpool, or transit day.</p>
          <p className="relative z-10 mt-2 hidden max-w-2xl text-sm leading-6 text-[#5c6b55] sm:block md:pr-32">Choose your ZIP code to compare practical routes, see what coworkers do, and estimate what one less day driving could save.</p>
          <a href="#why-this-matters" className="relative z-10 mt-2 hidden min-h-11 w-fit items-center gap-2 rounded-lg text-sm font-semibold text-[#31523c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#42634e] sm:flex">Why your commute matters <Icon name="arrow" className="!h-4 !w-4 rotate-90 motion-safe:animate-bounce motion-reduce:animate-none"/></a>
          <form onSubmit={findCommuteOptions} className="relative z-10 mt-3 grid gap-4 rounded-2xl border border-[#d5deca] bg-[#fbfcf5]/95 p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end md:p-5">
            <ZipCodeInput value={zipCode} onChange={value => { setZipCode(value); setZipError(''); }} error={zipError}/>
            <button type="submit" disabled={isCheckingZip} className={`${button} inline-flex min-h-12 items-center justify-center gap-3 whitespace-nowrap bg-[#2e503b] px-6 text-white shadow-sm transition-colors hover:bg-[#203c2b] disabled:cursor-wait disabled:opacity-70`}>{isCheckingZip ? 'Checking ZIP…' : 'See my commute options'} {!isCheckingZip && <Icon name="arrow" className="!h-4 !w-4"/>}</button>
          </form>
          <div className="relative z-10 mt-4 grid gap-3 sm:grid-cols-3">
            <div className="min-w-0 rounded-xl bg-[#f8f8ed] p-4"><div className="flex items-center gap-3"><Icon name="gift" className="text-[#567153]"/><p className="whitespace-nowrap font-serif text-xl">$2 / day</p></div><p className="mt-2 text-sm leading-5 text-[#59684f]">for eligible alternative commute days</p></div>
            <div className="min-w-0 rounded-xl bg-[#e2ece5] p-4"><div className="flex items-center gap-3"><Icon name="bus" className="text-[#396d65]"/><p className="whitespace-nowrap font-serif text-xl">Free rides</p></div><p className="mt-2 text-sm leading-5 text-[#59684f]">on Foothill Transit with the Class Pass</p></div>
            <div className="min-w-0 rounded-xl bg-[#f5eadb] p-4"><div className="flex items-center gap-3"><Icon name="ticket" className="text-[#8a633b]"/><p className="whitespace-nowrap font-serif text-xl">Up to $100 / mo</p></div><p className="mt-2 text-sm leading-5 text-[#685d4e]">in Metrolink reimbursement</p></div>
          </div>
        </section>}
        {page === 'My commute' && commuteStep === 'start' && <section id="why-this-matters" className="mt-4 scroll-mt-5 rounded-2xl border border-[#e1e4d7] bg-[#fdfdf9] p-6">
          <p className="text-xs font-semibold tracking-[1.4px] text-[#637155]">WHY THIS MATTERS</p>
          <h2 className="mt-2 max-w-4xl font-serif text-2xl">Faculty and staff commuting is about a quarter of Pomona’s transportation emissions.</h2>
          <div className="mt-5 grid gap-6 lg:grid-cols-[.65fr_1.35fr] lg:items-center">
            <p className="text-sm leading-7 text-[#59684f]">Finding a workable alternative can reduce that impact while lowering your commute costs.</p>
            <div>
              <div className="flex h-12 overflow-hidden rounded-xl text-xs font-semibold text-white"><div className="flex items-center justify-center bg-[#396d65]" style={{ width: '20%' }}>20%</div><div className="flex items-center justify-center bg-[#7fa89a]" style={{ width: '3%' }}><span className="sr-only">Faculty commuting: 3%</span></div><div className="flex items-center justify-center bg-[#d9ded8] text-[#58645e]" style={{ width: '77%' }}>Other transportation emissions · 77%</div></div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#59684f]"><span><i className="mr-2 inline-block h-3 w-3 rounded-sm bg-[#396d65]"/>Staff commuting · 20%</span><span><i className="mr-2 inline-block h-3 w-3 rounded-sm bg-[#7fa89a]"/>Faculty commuting · 3%</span></div>
              <p className="mt-3 text-xs leading-5 text-[#6a7565]">Institution-wide shares, not individual responsibility. Source: Pomona College 2026 Sustainability Annual Report</p>
            </div>
          </div>
        </section>}
        {page === 'My commute' && commuteStep === 'results' && <>
          <section className="rounded-2xl border border-[#d7dfca] bg-[#fdfdf9] p-5 shadow-[0_12px_35px_rgba(52,75,57,0.07)] md:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-[#637155]">Showing results for <strong className="text-[#294b37]">{templateData.area}{templateData.area.includes(templateData.zip) ? '' : ` (${templateData.zip})`}</strong> <span aria-hidden="true">·</span> <button onClick={() => setCommuteStep('start')} className="min-h-11 font-semibold text-[#31523c] underline decoration-[#9eb18e] underline-offset-4">Change ZIP</button></p>            </div>
            {resultType === 'grouped' && area && <p className="mb-3 rounded-lg bg-[#f0f3e8] p-3 text-sm text-[#59684f]">Your ZIP is grouped with {templateData.area}, the nearest area with enough survey responses.</p>}
            <div className="mt-2 grid gap-5 lg:grid-cols-[1.35fr_.65fr] lg:items-start">
              <div>
                <p className="text-xs font-semibold tracking-[1.4px] text-[#637155]">YOUR ANSWER VS. DRIVING</p>
                <h1 className="mt-2 font-serif text-[29px] leading-tight tracking-[-.7px] md:text-4xl">{variant.title}</h1>
                <p className="mt-3 text-base font-semibold leading-7 text-[#48604c]">{variant.comparison}</p>
                {scenario ? <p className="mt-2 text-sm text-[#637155]">Driving: about {templateData.drive_min} min plus parking (approximate).</p> : <p className="mt-2 text-sm text-[#637155]">Enter your distance in the calculator to compare travel time.</p>}
                {lead_option === 'carpool' && templateData.coworkers > 0 && <p className="mt-4 rounded-xl bg-[#f4eadc] p-4 text-sm font-semibold text-[#665d50]">{templateData.coworkers} coworkers near you.</p>}
                {showNeighborShare && <p className="mt-4 rounded-xl bg-[#eaf0dd] p-4 text-sm font-semibold text-[#53644b]">About {neighborShare}% of commute days from {templateData.area} are by walking, biking, transit, or carpool.</p>}
              </div>
              <div className="rounded-xl bg-[#eaf0dd] p-5">
                <p className="text-xs font-semibold tracking-[1.4px] text-[#586d4b]">ONE DAY A WEEK</p>
                {miles === '' ? <p className="mt-2 font-serif text-2xl">Enter miles below to estimate your value.</p> : <p className="mt-2 font-serif text-3xl">${savings}/month</p>}
                {miles !== '' && <p className="mt-1 text-sm font-semibold text-[#536248]">About ${annualValue} a year</p>}
                <p className="mt-3 text-sm leading-6 text-[#536248]">Gas saved plus eligible Pomona incentives.</p>
              </div>
            </div>
          </section>

          <section className="mt-5 rounded-2xl border border-[#e1e4d7] bg-[#fdfdf9] p-5 md:p-7">
            <p className="text-xs font-semibold tracking-[1.4px] text-[#637155]">YOUR TRIP, STEP BY STEP</p>
            <h2 className="mt-2 font-serif text-2xl">A simple first trip</h2>
            <ol className="mt-5 grid gap-3 md:grid-cols-3">{variant.steps.map((step, index) => <li key={step} className="rounded-xl bg-[#f0f3e8] p-4 text-sm leading-6 text-[#536248]"><span className="mb-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#31523c] font-semibold text-white">{index + 1}</span>{step}</li>)}</ol>
            {/* real direct routes from the GTFS schedules, or an honest "no direct route" */}
            {area && (areaRoutes.length > 0
              ? <div className="mt-5"><h3 className="text-sm font-semibold">Direct to campus from {templateData.area}, no transfers (times are approximate):</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-[#536248]">{areaRoutes.map(route => <li key={`${route.agency}-${route.route_short_name}`}>{route.route_text}</li>)}</ul></div>
              : <p className="mt-5 text-sm leading-6 text-[#536248]">There's no direct bus or train from {templateData.area} to campus in the current schedules. A trip with a transfer may still work.</p>)}
            <a href={tripPlannerLink} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#31523c] underline underline-offset-4">Get transit directions to Pomona College on Google Maps <Icon name="arrow" className="!h-4 !w-4"/></a>
          </section>

          <section className="mt-5 rounded-2xl border border-[#d7dfca] bg-[#fff8e9] p-5 md:flex md:items-center md:justify-between md:gap-6 md:p-6">
            <div><p className="text-xs font-semibold tracking-[1.4px] text-[#8a633b]">FIRST-TIME TIP</p><p className="mt-2 max-w-3xl text-sm leading-6 text-[#665d50]">{variant.tip}</p>{lead_option === 'reinforce' && <a href={sustainabilityOfficeUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Claim your $2/day</a>}</div>
            <button onClick={tryOneDay} className={`${button} mt-4 inline-flex shrink-0 items-center gap-2 bg-[#31523c] text-white md:mt-0`}>Pick a day to try it <Icon name="arrow" className="!h-4 !w-4"/></button>
          </section>

          <section className="mt-5 rounded-2xl border border-[#e1e4d7] bg-[#fdfdf9] p-5 md:p-6">
            <h2 className="font-serif text-2xl">Other options</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">{otherOptions.map(option => <article key={option.title} className="flex items-center gap-3 rounded-xl bg-[#f0f3e8] p-4"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white"><Icon name={option.icon}/></span><div><h3 className="font-semibold">{option.title}</h3><p className="mt-1 text-sm text-[#59684f]">Worth checking for days when your first option does not fit.</p></div></article>)}</div>
          </section>

          <details id="commute-calculator" className="group mt-5 scroll-mt-28 overflow-hidden rounded-2xl border border-[#e1e4d7] bg-[#fdfdf9]">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 p-5 font-serif text-2xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#42634e]">Commute calculator <span className="font-sans text-sm font-semibold text-[#31523c] group-open:hidden">Open calculator +</span><span className="hidden font-sans text-sm font-semibold text-[#31523c] group-open:inline">Close calculator −</span></summary>
            <div className="grid gap-5 border-t border-[#e1e4d7] p-5 xl:grid-cols-[1.15fr_1fr]">
          <div className="min-w-0"><p className="text-xs font-semibold tracking-[1.6px] text-[#637155]">COMMUTE CALCULATOR</p><h2 className="mt-2 font-serif text-2xl">What could one small switch save?</h2>
            <div role="tablist" aria-label="Commute mode" className="mt-5 grid grid-cols-4 gap-1 rounded-xl bg-[#f0f1e8] p-1">{modes.map(item => <button key={item.id} role="tab" aria-selected={mode === item.id} onClick={() => setMode(item.id)} className={`flex min-h-11 flex-wrap items-center justify-center gap-1 rounded-lg text-sm font-medium capitalize focus-visible:ring-2 focus-visible:ring-[#42634e] ${mode === item.id ? 'bg-white shadow-sm' : 'text-[#5e6b53]'}`}><Icon name={item.icon} className="!h-4 !w-4"/>{item.id}</button>)}</div>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <label className="text-sm text-[#59694f]">One-way distance
                <input aria-label="One-way commute in miles" type="number" min="1" max="100" placeholder={!area ? 'Enter miles' : undefined} value={miles} onChange={e => updateMiles(e.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-[#d9dfcf] px-3 font-semibold focus-visible:ring-2 focus-visible:ring-green-800"/>
                <span className="mt-1 block text-sm">{area ? <>Typical for {areaLabel(area)}: {area.miles} {area.miles === 1 ? 'mile' : 'miles'}.</> : 'Enter your typical one-way distance.'}</span>
              </label>
              <label className="min-w-0 text-sm text-[#59694f]">
                <span className="flex flex-wrap justify-between gap-1">Days per week: 1–5 <output className="font-semibold text-[#31523c]">{days} {days === 1 ? 'day' : 'days'}</output></span>
                <input aria-label="Days per week" aria-valuetext={`${days} ${days === 1 ? 'day' : 'days'} per week, ${trips} commute days per month`} type="range" min="1" max="5" step="1" value={days} onChange={e => setDays(Number(e.target.value))} className="mt-2 min-h-11 w-full cursor-pointer accent-[#31523c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#42634e]"/>
                <span aria-hidden="true" className="flex justify-between text-xs">{[1, 2, 3, 4, 5].map(day => <span key={day}>{day}</span>)}</span>
                <span className="mt-2 block text-sm">{trips} days switched per month</span>
              </label>
            </div>
            {mode === 'transit' && <div className="mt-4 rounded-xl bg-[#f2f3eb] p-3"><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={rail} onChange={e => setRail(e.target.checked)} className="h-5 w-5 accent-[#31523c]"/>My trip also includes Metrolink</label>{rail ? <p className="text-sm text-[#59694f]">Metrolink fare covered up to $100/month.</p> : <p className="text-sm text-[#59694f]">Foothill Transit fare: $0 with the Class Pass.</p>}</div>}
            <p className="mt-4 text-sm leading-6 text-[#637155]">20 commute days/month, 25 mpg, $5.39/gallon (California average). Days switched are prorated from a 5-day week: {days}/5 × 20 = {trips} days/month. Carpool assumes two people sharing gas equally. Incentives assume eligible commute days. Gas only; excludes parking, maintenance, and first/last-mile costs.</p>
          </div>
          <div className="min-w-0 rounded-2xl border border-[#dce2ce] bg-[#eaf0dd] p-5 md:p-6"><p className="text-xs font-semibold tracking-[1.5px] text-[#586d4b]">ESTIMATED VALUE</p>{miles === '' ? <p aria-live="polite" className="mt-4 font-serif text-3xl leading-tight">Enter your distance to calculate savings.</p> : <p aria-live="polite" className="mt-4 font-serif text-[42px] leading-tight">${savings}/month <span className="text-xl text-[#536248]">· about ${annualValue} a year</span></p>}<p className="mt-3 text-sm text-[#536248]">Gas saved + eligible Pomona incentives</p>
            {miles !== '' && <><dl className="mt-5 space-y-3 border-t border-[#ced8bd] pt-4 text-sm"><div className="flex justify-between gap-3"><dt>Gas saved{mode === 'carpool' ? ' (your half)' : ''}</dt><dd>${gas.toFixed(2)}</dd></div><div className="flex justify-between gap-3"><dt>$2/day × {trips} commute days</dt><dd>${incentive.toFixed(2)}</dd></div>{mode === 'transit' && <><div className="flex justify-between gap-3"><dt>Foothill Class Pass fare</dt><dd>$0</dd></div>{rail && <div className="flex justify-between gap-3"><dt>Metrolink fare</dt><dd>Covered up to $100/month</dd></div>}</>}</dl>
            {mode === 'transit' && rail && <p className="mt-4 text-sm leading-6 text-[#536248]">Metrolink fare covered up to $100/month. This is not added to your savings above.</p>}
            {(mode === 'walk' || mode === 'bike') && <p className="mt-4 text-sm leading-6 text-[#536248]">Check distance, safe routes, and heat before choosing an active commute.</p>}</>}
          </div>
            </div>
          </details>

          <section className="mt-5">
            <h2 className="font-serif text-2xl">Perks that lower commute costs</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">{programs.map(program => <article key={program.title} className="flex min-w-0 flex-col rounded-2xl border border-[#e1e4d7] bg-[#fdfdf9] p-5">
              <span style={{ background: program.color }} className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl"><Icon name={program.icon}/></span>
              <p className="text-xs font-semibold tracking-wide text-[#637155]">{program.tag}</p><p className="mt-3 font-serif text-2xl">{program.amount}</p><h3 className="mt-2 font-semibold">{program.title}</h3>
              <p className="mb-4 mt-2 text-sm leading-6 text-[#5c6b53]">{program.description}</p><a href={sustainabilityOfficeUrl} target="_blank" rel="noreferrer" className="mt-auto inline-flex min-h-11 items-center justify-between text-sm font-semibold underline underline-offset-4">How to sign up <Icon name="arrow" className="!h-4 !w-4"/></a>
            </article>)}</div>
          </section>

          {area && <section className="mt-5"><h2 className="mb-4 font-serif text-2xl">Your area</h2><AreaMap area={area}/></section>}
          <p className="mt-4 text-sm text-[#637155]">Confirm current enrollment, eligibility, and claim requirements with the Sustainability Office.</p>
        </>}
        {page === 'Our impact' && <ImpactChart/>}
        {page === 'About the data' && <div className="grid gap-5 md:grid-cols-2">
          {[
            { title: 'Data source', text: 'Commute patterns and annual drive-alone mileage come from Pomona’s FY26 commute survey. Project-supplied figures estimate staff commuting at 20% and faculty commuting at 3% of transportation emissions. The project uses FY14 as the baseline and the College’s 2030 goals for comparison.' },
            { title: 'Who responded', text: 'The FY26 survey was completed by 32% of faculty and 43% of staff. Results describe respondents and may not represent everyone who works at Pomona.' },
            { title: 'ZIP matching and privacy', text: 'Spaces and ZIP+4 entries are normalized to the first five digits. Exact survey-area ZIPs match directly. For other valid ZIPs, the browser uses Zippopotam.us centroid data to estimate distance: ZIPs within about 10 miles are grouped with the nearest eligible survey area. The ZIP is not stored by this tool.' },
            { title: 'Transit data', text: 'Route and schedule information comes from Foothill Transit and Metrolink schedules. Service can change; confirm your stop, departure time, transfers, and return trip with the operator before traveling.' },
            { title: 'Calculator assumptions', text: 'The estimate uses 20 commute days/month, 25 mpg, and $5.39/gallon (California average). The slider prorates switched days from a 5-day week. Carpool assumes two people share gas equally. Incentives assume the selected commute days are eligible.' },
            { title: 'Limitations', text: 'ZIP centroids, map boundaries, proximity groups, and typical distances are approximate. Savings exclude parking, maintenance, and first/last-mile costs. Survey response rates may introduce bias, and schedules, gas prices, and incentive rules can change.' },
          ].map(section => <section key={section.title} className="rounded-2xl border border-[#e1e4d7] bg-[#fdfdf9] p-6"><h2 className="font-serif text-2xl">{section.title}</h2><p className="mt-3 text-sm leading-7 text-[#5c6b53]">{section.text}</p></section>)}
        </div>}
        <footer className="mt-8 border-t border-[#e0e4d6] pt-5 text-sm leading-6 text-[#637155]">A DS 190 student project with the Pomona Sustainability Office. Data: FY26 commute survey; only areas with 10+ respondents are shown. See About the data for methods and limitations.</footer>
      </main>
    </div>
  </div>;
}
