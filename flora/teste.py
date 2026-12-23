import sqlite3, threading, tempfile
from concurrent.futures import ThreadPoolExecutor
with tempfile.TemporaryDirectory() as d:
 db=d+'/teste.db'
 c=sqlite3.connect(db)
 c.execute('create table reservas(cliente text,profissional text,horario text,unique(profissional,horario))')
 barrier=threading.Barrier(2)
 def confirmar(nome):
  with sqlite3.connect(db) as conn:
   barrier.wait()
   return conn.execute("insert or ignore into reservas values (?, 'Bia', '2026-12-23 18:00')",(nome,)).rowcount
 with ThreadPoolExecutor(2) as pool:
  for i in range(20):
   c.execute('delete from reservas'); c.commit()
   assert sum(pool.map(confirmar,['Lia','Ana']))==1 and c.execute("select count(*) from reservas").fetchone()==(1,)
 print('20 disputas de horário, uma reserva por rodada')
