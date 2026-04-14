// js/src/types.ts

export type Units = 'feet' | 'meters';

export interface Point6D {
  lat: number;     // decimal degrees
  lng: number;     // decimal degrees
  alt: number;     // feet or meters (depending on units)
  speed: number;   // knots
  course: number;  // degrees [0–360)
  time: number;    // seconds (usually relative)
}

export type Point6DTuple = [number, number, number, number, number, number];