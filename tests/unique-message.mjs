import {uniqueMessage} from '../server/unique-message.ts';
const cases=[
 [{code:'23505',detail:'Key (player_code)=(ESTT-131) already exists.',constraint:'player_profiles_code'},'That player code is already taken.'],
 [{code:'23505',detail:'Key (email)=(a@b.test) already exists.',constraint:'app_users_email_key'},'That email address is already in use.'],
 [{code:'23505',detail:'Key (verified_mobile)=(+919000000000) already exists.',constraint:'player_profiles_verified_mobile_key'},'That mobile number is already in use.'],
 [{code:'23505',constraint:'some_other_key'},'That record already exists.']
];
let bad=0;
for(const [err,want] of cases){const got=uniqueMessage(err);const ok=got===want;if(!ok)bad++;console.log(ok?'ok  ':'FAIL',JSON.stringify(got),ok?'':'want '+want)}
console.log(bad?bad+' failed':'all passed');
process.exit(bad?1:0);
