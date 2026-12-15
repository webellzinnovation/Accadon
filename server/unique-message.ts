/* A duplicate tells the admin which field collided. The constraint name and the
   Postgres detail both carry the column, and a generic "already exists" message
   has already misled an admin once, so the field is named. */
const UNIQUE_LABELS:{[k:string]:string}={email:'That email address is already in use.',phone:'That phone number is already in use.',verified_mobile:'That mobile number is already in use.',mobile:'That mobile number is already in use.',player_code:'That player code is already taken.',code:'That code is already taken.',slug:'That web address is already taken.',name:'That name is already taken.',display_name:'That name is already taken.'};
export function uniqueMessage(err:unknown):string{
 const e=err as {constraint?:string;detail?:string;message?:string};
 const detail=typeof e?.detail==='string'?e.detail:'';
 const m=/Key \(([^)]+)\)=/.exec(detail);
 const cols=(m?m[1]:'').split(',').map(c=>c.trim().replace(/"/g,''));
 if(cols.length)for(const c of cols){const label=UNIQUE_LABELS[c];if(label)return label}
 const constraint=typeof e?.constraint==='string'?e.constraint:'';
 for(const [col,label] of Object.entries(UNIQUE_LABELS))if(constraint.includes(col))return label;
 return 'That record already exists.';
}
