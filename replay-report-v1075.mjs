export function flagMatch({api,kind,key,version,ready=async()=>{},doc=document}){
 if(doc.getElementById('replay-flag-dialog'))return;
 const dialog=doc.createElement('dialog');
 dialog.id='replay-flag-dialog';dialog.setAttribute('aria-label','Flag this match');
 dialog.innerHTML='<form><h2>Flag this match</h2><p>Your note and match history go to the SUITS developers, not your opponent.</p><label>Category <select name="category"><option value="bug">Rules / bug</option><option value="balance">Balance</option><option value="audio">Audio</option><option value="ui">Interface</option><option value="other">Other</option></select></label><p><label>What happened?<br><textarea name="note" rows="3" minlength="3" maxlength="500" required></textarea></label></p><p role="status"></p><div class="row"><button type="button">Cancel</button><button type="submit" class="primary">Send report</button></div></form>';
 const form=dialog.querySelector('form'),status=dialog.querySelector('[role=status]'),send=form.querySelector('[type=submit]');
 form.querySelector('[type=button]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 form.addEventListener('submit',async e=>{
   e.preventDefault();if(send.disabled)return;
   const data=new FormData(form);send.disabled=true;status.textContent='Sending…';
   try{
     await ready();
     await api.devRoom({action:'flagReplay',kind,key,version,category:data.get('category'),note:String(data.get('note')).trim()});
     status.textContent='Report sent to the SUITS developers.';
     form.querySelector('[type=button]').textContent='Done';
   }catch(error){status.textContent=error.message||'Could not send. Try again.';send.disabled=false;}
 });
 doc.body.append(dialog);dialog.showModal();
}
