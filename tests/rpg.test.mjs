import test from "node:test";
import assert from "node:assert/strict";
import {createRpgState,awardExperience,spendAttributePoint,getDerivedPlayerStats} from "../game/rpg.js";
test("experience and multiple level-ups grant one point per level",()=>{const s=createRpgState();assert.equal(awardExperience(s,350).levelsGained,2);assert.equal(s.level,3);assert.equal(s.experience,50);assert.equal(s.experienceToNextLevel,300);assert.equal(s.unspentAttributePoints,2);});
test("strength and agility affect melee damage and movement, not bow damage",()=>{const d=getDerivedPlayerStats(createRpgState({strength:2,agility:3}));assert.equal(d.meleeDamage,30);assert.equal(d.moveSpeed,3.1*1.15);assert.equal(d.bowDamage,16);});
test("attribute points cannot be spent twice or on unknown attributes",()=>{const s=createRpgState();assert.equal(spendAttributePoint(s,"strength"),false);s.unspentAttributePoints=1;assert.equal(spendAttributePoint(s,"agility"),true);assert.equal(s.agility,1);assert.equal(s.unspentAttributePoints,0);assert.throws(()=>spendAttributePoint(s,"luck"),/Unsupported/);});
