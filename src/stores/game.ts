import { create } from 'zustand';
import { persist } from 'zustand/middleware';
type State = { paused:boolean; speed:number; hour:number; day:number; night:boolean; selected:number|null; cinematic:boolean; clean:boolean; set:(s:Partial<Omit<State,'set'|'tick'>>) => void; tick:(dt:number)=>void };
export const useGame = create<State>()(persist((set)=>({paused:false,speed:1,hour:9,day:1,night:false,selected:null,cinematic:false,clean:false,set:(s)=>set(s),tick:(dt)=>set(s=>s.paused?{}:{hour:(s.hour+dt*s.speed/80)%24,day:s.day+(s.hour+dt*s.speed/80>=24?1:0)})}),{name:'cozy-kopitiam-v1',partialize:s=>({hour:s.hour,day:s.day,night:s.night})}));
