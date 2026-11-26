const copy = value => JSON.parse(JSON.stringify(value));
const users = [
  { id: 'mira', name: 'Mira Sol', bio: 'Collecting small light and long walks.' },
  { id: 'noa', name: 'Noa Park', bio: 'A little color from ordinary days.' },
  { id: 'eli', name: 'Eli Rowan', bio: 'Notes from the edges of town.' },
  { id: 'ren', name: 'Ren Ito', bio: 'Windows, weather, and quiet corners.' },
  { id: 'inez', name: 'Inez Vale', bio: 'A notebook of curious places.' },
];
const startingPosts = [
  { id: 'p-noa', author: 'noa', caption: { en: 'The last bright strip before the day folded in.', zh: '白日将尽时，天边留下最后一抹明亮。' }, art: 'coast', order: 50, likes: 3, liked: false, comments: [{ author: 'Mira', text: { en: 'That light stayed with me.', zh: '那束光一直留在我的记忆里。' } }] },
  { id: 'p-eli', author: 'eli', caption: { en: 'The window turned the rain into a softer kind of light.', zh: '雨水让窗边的光变得柔和。' }, art: 'window', order: 40, likes: 2, liked: false, comments: [] },
  { id: 'p-mira', author: 'mira', caption: { en: 'A familiar path, a different hour.', zh: '熟悉的小径，换了一个时刻。' }, art: 'field', order: 30, likes: 1, liked: false, comments: [] },
  { id: 'p-ren', author: 'ren', caption: { en: 'A quiet path after the afternoon rain.', zh: '午后雨停，一条安静的小路。' }, art: 'field', order: 20, likes: 4, liked: false, comments: [] },
  { id: 'p-inez', author: 'inez', caption: { en: 'Three colors from a small corner of the market.', zh: '从市场一角收集来的三种颜色。' }, art: 'coast', order: 10, likes: 0, liked: false, comments: [] },
];
export function initialState() {
  return { viewer: 'mira', follows: new Set(['noa', 'eli']), posts: copy(startingPosts), page: 1, pageSize: 2, sequence: 51 };
}
function validate(state) {
  if (!state || !Array.isArray(state.posts) || !(state.follows instanceof Set)) throw new TypeError('Invalid sandbox state');
}
export function feedPosts(state) {
  validate(state);
  return state.posts.filter(p => p.author === state.viewer || state.follows.has(p.author)).slice().sort((a,b) => b.order-a.order || b.id.localeCompare(a.id));
}
export function pagePosts(state) {
  const all=feedPosts(state), start=(state.page-1)*state.pageSize;
  return { items: all.slice(start,start+state.pageSize), total: all.length, page: state.page, pages: Math.max(1,Math.ceil(all.length/state.pageSize)) };
}
export function followUser(state, userId) {
  validate(state); if (!users.some(u=>u.id===userId) || userId===state.viewer) throw new RangeError('Unknown or self profile');
  const next={...state, follows:new Set(state.follows)}; next.follows.add(userId); next.page=1; return next;
}
export function unfollowUser(state, userId) {
  validate(state); const next={...state, follows:new Set(state.follows)}; next.follows.delete(userId); next.page=1; return next;
}
export function addPost(state, caption, art) {
  validate(state); if (typeof caption!=='string' || caption.length>700) throw new RangeError('Caption must be 0–700 characters'); if (!['coast','window','field'].includes(art)) throw new RangeError('Unknown synthetic artwork');
  const next={...state,posts:state.posts.map(p=>({...p,comments:p.comments.map(c=>({...c}))})),sequence:state.sequence+1,page:1};
  next.posts.push({id:`p-local-${next.sequence}`,author:state.viewer,caption:{en:caption.trim(),zh:caption.trim()},art,order:next.sequence,likes:0,liked:false,comments:[]});return next;
}
export function toggleLike(state, postId) {
  validate(state); const next={...state,posts:state.posts.map(p=>p.id===postId?{...p,liked:!p.liked,likes:p.likes+(p.liked?-1:1)}:{...p})};
  if (!next.posts.some(p=>p.id===postId)) throw new RangeError('Unknown post');return next;
}
export function addComment(state, postId, author, text) {
  validate(state); const body=typeof text==='string'?text.trim():''; if (!body || body.length>280) throw new RangeError('Comment must be 1–280 characters');
  let found=false;const next={...state,posts:state.posts.map(p=>{if(p.id!==postId)return {...p};found=true;return {...p,comments:[...p.comments,{author,text:{en:body,zh:body}}]}})};if(!found)throw new RangeError('Unknown post');return next;
}
export function setPage(state, page) {
  validate(state);const pages=Math.max(1,Math.ceil(feedPosts(state).length/state.pageSize));if(!Number.isInteger(page)||page<1||page>pages)throw new RangeError('Page out of range');return {...state,page};
}
export function people(state) {
  validate(state);return users.filter(u=>u.id!==state.viewer).map(u=>({...u,following:state.follows.has(u.id)}));
}
export function suggestions(state) { return people(state).filter(u=>!u.following); }
export function profile(state) {validate(state);return {user:users.find(u=>u.id===state.viewer),following:state.follows.size};}
export function resetState() {return initialState();}
