import pathlib,plistlib,subprocess,sys,datetime
app=pathlib.Path(sys.argv[1]);name=sys.argv[2];dest=pathlib.Path(sys.argv[3])/app.name
p=app/'Contents/Info.plist';d=plistlib.loads(p.read_bytes());d['CFBundleName']=name;d['CFBundleDisplayName']=name
is_test=(app/'Contents/Resources/wish-test-root.txt').exists()
d['CFBundleIdentifier']='local.hyrule.companion.v15.wish-test' if is_test else 'local.hyrule.companion.v15'
p.write_bytes(plistlib.dumps(d))
if is_test:
 p=app/'Contents/Resources/web/launcher.html';s=p.read_text().replace('向女神许愿 · 游戏内生成物品','许愿验证版 · 使用独立存档副本');p.write_text(s)
subprocess.run(['codesign','--force','--sign','-',str(app)],check=True)
subprocess.run(['codesign','--verify','--deep','--strict',str(app)],check=True)
if dest.exists():
 backup=dest.parent.parent/'.build'/('previous-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')+'.app')
 dest.rename(backup)
app.rename(dest)
