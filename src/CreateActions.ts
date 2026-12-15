/* The one create action that fits the page you are on, in one place.

   The dock's lime plus reads this list: it runs the action whose page matches the
   route you are on, and on any other page it opens a sheet listing them all.
   A fourth action later is one more line here plus the page it opens. */
export type CreateAction={
 id:string;
 label:string;
 hint:string;
 page:string;          // the academy route the action lives on
 verb:string;          // what the page does when it opens with ?new=1
};

export const CREATE_ACTIONS:CreateAction[]=[
 {id:'player',label:'New player',hint:'Name, date of birth, phone and first package',page:'players',verb:'open the add-player form'},
 {id:'assessment',label:'Assessment log',hint:'A rating, strengths and the next focus',page:'assessments',verb:'open the assessment form'},
 {id:'plan',label:'New plan',hint:'Sessions a week and the monthly fee',page:'subscriptions',verb:'open the plan form'},
];

/* The academy page a route belongs to, so both /academy/players and a deeper
   /academy/players/... resolve to the same action. */
const pageOf=(path:string)=>path.replace(/^.*\/academy\//,'').split(/[/?#]/)[0];

export const createForRoute=(path:string):CreateAction|undefined=>{
 const page=pageOf(path);
 return CREATE_ACTIONS.find(a=>a.page===page);
};

export const createHref=(a:CreateAction,base=import.meta.env.BASE_URL)=>base+'academy/'+a.page+'?new=1';

/* The page reads this once on mount: it is how the plus reaches the page's own form. */
export const wantsCreate=()=>typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('new')==='1';
