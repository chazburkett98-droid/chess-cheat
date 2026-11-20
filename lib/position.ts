export const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const STUDY='r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 4 6';
export const glyphs:Record<string,string>={K:'♚',Q:'♛',R:'♜',B:'♝',N:'♞',P:'♟',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
export const names:Record<string,string>={k:'King',q:'Queen',r:'Rook',b:'Bishop',n:'Knight',p:'Pawn'};
export function expand(fen:string):string[]{return fen.split(' ')[0].split('/').flatMap(r=>[...r].flatMap(c=>/[1-8]/.test(c)?Array(Number(c)).fill(''):c));}
export function placement(cells:string[]):string{return Array.from({length:8},(_,r)=>{let s='',empty=0;for(const p of cells.slice(r*8,r*8+8)){if(!p)empty++;else{if(empty)s+=empty;empty=0;s+=p;}}return s+(empty||'');}).join('/');}
export function square(index:number):string{return 'abcdefgh'[index%8]+(8-Math.floor(index/8));}
export function squareIndex(s:string):number{return (8-Number(s[1]))*8+'abcdefgh'.indexOf(s[0]);}
