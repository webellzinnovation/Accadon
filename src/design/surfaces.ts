/* ONE list of every surface and the design it is on. Converting a surface is one
   edit in this file plus its markup, and nothing else has to know:
   - the runtime reads it to set <html data-design="kit|legacy">, and the legacy
     stylesheets only match under [data-design="legacy"], so a converted surface
     cannot inherit an old rule at all;
   - tests/design-rules.mjs reads it to fail the build when a component whose
     surfaces are all converted still uses an old class or an off-palette colour.
   A component is only checked once every surface in it says kit, because a file
   with one converted tab and five old ones shares its classes between them. */
export type Design='kit'|'legacy';
export type Surface={id:string;component:string;design:Design;note?:string};

export const SURFACES:Surface[]=[
 /* Superadmin console, one tab at a time. */
 {id:'console:overview',component:'src/SuperConsole.tsx',design:'kit'},
 {id:'console:academies',component:'src/SuperConsole.tsx',design:'legacy'},
 {id:'console:academy-detail',component:'src/SuperConsole.tsx',design:'legacy'},
 {id:'console:plans',component:'src/SuperConsole.tsx',design:'legacy'},
 {id:'console:tournaments',component:'src/SuperConsole.tsx',design:'legacy'},
 {id:'console:users',component:'src/SuperConsole.tsx',design:'legacy'},
 {id:'console:account',component:'src/SuperConsole.tsx',design:'legacy'},
 /* Academy, coach, family, player and organizer workspace: the frame is old, the
   pages inside it are already on the kit, so the surfaces stay legacy until the
   frame is converted. */
 {id:'workspace:tournaments',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:entries',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:batches',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:players',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:assess',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:users',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:payments',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:notifications',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:subscription',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:website',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:requests',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:account',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:officiating',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:progress',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'workspace:activity',component:'src/LiveWorkspace.tsx',design:'legacy'},
 {id:'parent:workspace',component:'src/ParentWorkspace.tsx',design:'legacy'},
 /* Public and tournament-run surfaces: never converted. */
 {id:'public:home',component:'src/main.tsx',design:'legacy'},
 {id:'public:tournaments',component:'src/TournamentsPage.tsx',design:'legacy'},
 {id:'public:tournament',component:'src/PublicTournament.tsx',design:'legacy'},
 {id:'public:site',component:'src/SitePage.tsx',design:'legacy'},
 {id:'public:inquiry',component:'src/InquiryForm.tsx',design:'legacy'},
 {id:'public:partner',component:'src/PartnerRegister.tsx',design:'legacy'},
 {id:'public:onboarding',component:'src/PartnerOnboarding.tsx',design:'legacy'}
];

export const designOf=(id:string):Design=>SURFACES.find(s=>s.id===id)?.design??'legacy';
/* Components whose every surface is converted: the design check enforces these. */
export const convertedComponents=():string[]=>{
 const byComponent=new Map<string,Design[]>();
 for(const s of SURFACES){byComponent.set(s.component,[...(byComponent.get(s.component)||[]),s.design])}
 return Array.from(byComponent.entries()).filter(([,d])=>d.length>0&&d.every(x=>x==='kit')).map(([c])=>c);
};
