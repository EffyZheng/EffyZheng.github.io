import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, feedPosts, pagePosts, followUser, unfollowUser, addPost, toggleLike, addComment, setPage, suggestions, people, profile, resetState } from './state.mjs';

test('initial feed contains only viewer and followed authors, newest first',()=>{
 const s=initialState();assert.deepEqual(feedPosts(s).map(p=>p.id),['p-noa','p-eli','p-mira']);assert.deepEqual(pagePosts(s).items.map(p=>p.id),['p-noa','p-eli']);assert.equal(pagePosts(s).pages,2);
});
test('following expands the feed and unfollowing removes posts without deleting them',()=>{
 let s=followUser(initialState(),'ren');assert.ok(feedPosts(s).some(p=>p.id==='p-ren'));s=unfollowUser(s,'ren');assert.ok(!feedPosts(s).some(p=>p.id==='p-ren'));assert.ok(s.posts.some(p=>p.id==='p-ren'));
});
test('follow rejects a missing profile and self-follow',()=>{assert.throws(()=>followUser(initialState(),'mira'),RangeError);assert.throws(()=>followUser(initialState(),'nobody'),RangeError)});
test('new post appears first with allowed synthetic art',()=>{const s=addPost(initialState(),'  Notes from today. ','field');assert.equal(feedPosts(s)[0].caption.en,'Notes from today.');assert.equal(feedPosts(s)[0].caption.zh,'Notes from today.');assert.equal(feedPosts(s)[0].author,'mira');assert.throws(()=>addPost(s,'x','remote'),RangeError);assert.throws(()=>addPost(s,'x'.repeat(701),'field'),RangeError)});
test('likes toggle idempotently between the two states',()=>{let s=toggleLike(initialState(),'p-noa');assert.equal(s.posts.find(p=>p.id==='p-noa').likes,4);s=toggleLike(s,'p-noa');assert.equal(s.posts.find(p=>p.id==='p-noa').likes,3);assert.throws(()=>toggleLike(s,'missing'),RangeError)});
test('comments require content and are bounded',()=>{let s=addComment(initialState(),'p-eli','Mira','  Lovely quiet light. ');assert.deepEqual(s.posts.find(p=>p.id==='p-eli').comments,[{author:'Mira',text:{en:'Lovely quiet light.',zh:'Lovely quiet light.'}}]);assert.throws(()=>addComment(s,'p-eli','Mira',' '),RangeError);assert.throws(()=>addComment(s,'p-eli','Mira','x'.repeat(281)),RangeError)});
test('pagination changes the visible page and rejects invalid pages',()=>{let s=setPage(initialState(),2);assert.deepEqual(pagePosts(s).items.map(p=>p.id),['p-mira']);assert.throws(()=>setPage(s,0),RangeError)});
test('reset restores synthetic demo state and suggestions',()=>{const s=followUser(initialState(),'ren');const fresh=resetState();assert.equal(profile(fresh).following,2);assert.deepEqual(suggestions(fresh).map(x=>x.id),['ren','inez']);assert.deepEqual(people(fresh).map(x=>x.following),[true,true,false,false]);assert.equal(feedPosts(fresh).length,3);assert.equal(feedPosts(s).length,4)});
