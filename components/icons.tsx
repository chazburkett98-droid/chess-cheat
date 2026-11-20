import type { CSSProperties } from 'react';
export function Icon({name,size=18,className='',style}:{name:string;size?:number;className?:string;style?:CSSProperties}) {
 const paths:Record<string,React.ReactNode>={
 screen:<><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/></>,
 scan:<><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M7 12h10m-5-5v10"/></>,
 arrow:<><path d="m9 5 7 7-7 7"/></>,
 play:<path d="m8 5 11 7-11 7Z"/>,pause:<><path d="M8 5v14M16 5v14"/></>,stop:<rect x="6" y="6" width="12" height="12" rx="2"/>,
 flip:<><path d="M4 7h15l-4-4M20 17H5l4 4M20 7v4M4 17v-4"/></>,edit:<><path d="m16 3 5 5L8 21H3v-5ZM13 6l5 5"/></>,
 settings:<><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/></>,
 upload:<><path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/></>,check:<path d="m5 12 4 4L19 6"/>,close:<path d="m6 6 12 12M6 18 18 6"/>,
 bolt:<path d="m13 2-9 12h7l-1 8 10-13h-7Z"/>, book:<><path d="M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3ZM12 6v16"/></>,
 history:<><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7m2-5v6l4 2"/></>,info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/></>,
 copy:<><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/></>,folder:<path d="M3 6h7l2 3h9v11H3Z"/>,chevron:<path d="m6 9 6 6 6-6"/>,target:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></>,
 };
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden="true">{paths[name]||paths.info}</svg>
}
