// @ts-nocheck — imperative WebGL scene code: verified by rendering, not by the type checker
import prologue from './prologue.js';
import candles from './candles.js';
import engineer from './engineer.js';
import freelance from './freelance.js';
import mentor from './mentor.js';
import arena from './arena.js';
import opensource from './opensource.js';
import epilogue from './epilogue.js';

/** story order — each zone's id matches a chapter id in content.js */
export const ZONES = [prologue, candles, engineer, freelance, mentor, arena, opensource, epilogue];
