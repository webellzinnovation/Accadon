/* One count, said properly. "1 fixtures" is the shape of bug that repeats in
   every count on every page, so a count goes through here and nowhere else. */
export const plural=(n:number,one:string,many?:string)=>`${n} ${n===1?one:(many||one+'s')}`;
