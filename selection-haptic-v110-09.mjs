// A short, best-effort vibration for supported web devices. No synthetic iOS haptic or native bridge claim.
export function selectionHaptic(enabled=true,device=globalThis.navigator){
 if(!enabled||typeof device?.vibrate!=='function')return false;
 try{return device.vibrate(8)===true}catch{return false}
}
