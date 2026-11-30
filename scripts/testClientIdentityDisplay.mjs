import assert from 'node:assert/strict';
import {clientDisplayName,projectCalendarClientNames} from '../src/utils/clientIdentityDisplay.js';
import {profileDateLabel} from '../src/utils/clientProfileRead.js';
import {clientListPage} from '../src/utils/clientVisibleMetrics.js';
const client={id:'client-doc',linkedUserId:'auth-distinct',firstName:'New',lastName:'Name',prenom:'Old',nom:'Name'};
assert.equal(clientDisplayName(client),'New Name');
assert.equal(clientDisplayName({...client,firstName:'',lastName:''}),'');
assert.equal(clientDisplayName({prenom:'Legacy',nom:'Name'}),'Legacy Name');
assert.equal(clientListPage([client],'New').filtered.length,1);
assert.equal(clientListPage([client],'Old').filtered.length,0);
const titleFor=name=>`Bilan nutrition pour ${name}`;
const events=[{id:'one',clientId:'client-doc',_clientName:'Old Name',title:'Old Name - Training - Session',_programmeName:'Training',_sessionTitle:'Session'},
 {id:'two',clientId:'client-doc',_clientName:'Old Name',title:titleFor('Old Name'),_sessionTitle:titleFor('Old Name')},
 {id:'three',clientId:'client-doc',_clientName:'Old Name',title:'Custom title'},
 {id:'four',clientId:'other',_clientName:'Other',title:'Custom'},
 {id:'five',clientId:'client-doc',type:'group',title:'Group',_clientName:'Group'},
 {id:'six',clientId:'auth-distinct',_clientName:'Unmatched identity',title:'Unknown'}];
const before=JSON.stringify(events);
const projected=projectCalendarClientNames(events,[client],titleFor);
assert.equal(projected[0].title,'New Name - Training - Session');
assert.equal(projected[1]._sessionTitle,titleFor('New Name'));
assert.equal(projected[1].title,titleFor('New Name'));
assert.equal(projected[2].title,'Custom title');
assert.equal(projected[2]._clientName,'New Name');
for(const i of [3,4,5])assert.equal(projected[i],events[i]);
assert.equal(JSON.stringify(events),before);
assert.equal(projectCalendarClientNames(events,[{...client,firstName:'Newest'}],titleFor)[0]._clientName,'Newest Name');
assert.equal(projectCalendarClientNames(events,[{...client,firstName:'',lastName:''}],titleFor)[0]._clientName,'');
assert.equal(profileDateLabel('1997-07-23','fr'),'23/07/1997');
assert.equal(profileDateLabel('1997-07-23','en-US'),'07/23/1997');
assert.equal(profileDateLabel('1997-07-23','de'),'23.07.1997');
assert.equal(profileDateLabel('2025-02-31','fr'),'');
assert.equal(profileDateLabel('','fr'),'');
console.log('PASS client identity: canonical/clear, search, warm-cache projection, scoped IDs, custom/group preservation, immutable events, localized birthday');

assert.equal(profileDateLabel({seconds:869616000},'fr'),'23/07/1997');
assert.equal(clientDisplayName(null),'');
