const check=(ok,msg)=>{if(!ok)throw Error(msg)};
await T.go('/s/jobs');
check(!T.q('.jg-results')&&T.qa('.jg-guide button').length===5,'首次引导');
await T.type('.jg-compose textarea','上海产品经理校招');
T.q('[aria-label="发送目标要求"]').click();await T.sleep(150);
await T.click('确认并保存这套目标');
check(!T.q('.jg-draft')&&T.qa('.jg-job').length>=3,'产品经理结果和保存状态');
for(const b of T.qa('.jg-edge')){b.click();await T.sleep(100);check(T.q('.jg-reason'),'条件依据')}
check(T.q('.jg-reason details')&&T.has('专业能力画像'),'画像');
await T.click('启用画像筛选');check(T.q('.jg-chip.ability'),'加入筛选');
await T.go('/s/apps/a9/resume');
for(const t of ['收起列表','收起日历','展开职位列表','展开投递日历']){
 await T.click(t);const box=T.q('.ad-chat').getBoundingClientRect();
 check(box.width>450&&box.height>280&&box.right<=innerWidth+1,'对话区可见 '+t);
}
return {ok:true}
