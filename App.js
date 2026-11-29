// App.js — Expo / React Native. Sin librerías externas: solo "react" y "react-native".
import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, Pressable, FlatList, ScrollView, Modal,
  StyleSheet, StatusBar, Alert, BackHandler, Platform,
} from 'react-native';

const C = {
  bg: '#050A1C', card: '#111D44', field: '#0B1636', border: '#2A3D86',
  accent: '#3B5BDB', text: '#E8EDFF', muted: '#8EA0D8', green: '#22C55E', red: '#EF4444',
};
const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';
const DAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const p2 = (n) => String(n).padStart(2, '0');
const fmt = (m) => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;
const fmtHms = (s) => `${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)}`;
const nowSec = () => { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); };

// ---------- Mini ORM en memoria (sin base de datos, sin librerías) ----------
// Repository<T>: CRUD genérico con id autoincremental. id vacío/0 = INSERT, id existente = UPDATE.
class Repository {
  constructor(seed = []) {
    this.rows = [];
    this.seq = 0;
    this.listeners = new Set();
    seed.forEach((r) => this.save(r));
  }
  subscribe(fn) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  emit() { this.listeners.forEach((fn) => fn()); }
  findAll() { return [...this.rows]; }
  findById(id) { return this.rows.find((r) => r.id === id) || null; }
  find(predicate) { return this.rows.filter(predicate); }
  count() { return this.rows.length; }
  save(entity) {
    let saved;
    if (!entity.id) {
      this.seq += 1;
      saved = { ...entity, id: this.seq };
      this.rows.push(saved);
    } else {
      saved = { ...entity };
      const i = this.rows.findIndex((r) => r.id === entity.id);
      if (i >= 0) this.rows[i] = saved;
      else { this.seq = Math.max(this.seq, entity.id); this.rows.push(saved); }
    }
    this.emit();
    return saved;
  }
  deleteById(id) {
    const before = this.rows.length;
    this.rows = this.rows.filter((r) => r.id !== id);
    this.emit();
    return this.rows.length < before;
  }
  deleteAll() { this.rows = []; this.emit(); }
}

class ActivityRepository extends Repository {
  findOrdered() { return this.findAll().sort((a, b) => a.from - b.from); }
  findCurrent(sec) { return this.rows.find((a) => sec >= a.from * 60 && sec < a.to * 60) || null; }
  findNext(sec) { return this.findOrdered().find((a) => a.from * 60 > sec) || null; }
}
class EventRepository extends Repository {}

// Hook: re-renderiza el componente cuando el repositorio cambia y devuelve todas las filas.
function useRepository(repo) {
  const [, force] = useState(0);
  useEffect(() => repo.subscribe(() => force((v) => v + 1)), [repo]);
  return repo.findAll();
}

const INITIAL = [
  { id: 1, name: 'Rutina de mañana', from: 360, to: 540, days: [0, 1, 2, 3, 4] },
  { id: 2, name: 'Actividad 1', from: 540, to: 630, days: [0, 2, 4] },
  { id: 3, name: 'Actividad 2', from: 630, to: 720, days: [0, 1, 2, 3, 4] },
  { id: 4, name: 'Almuerzo', from: 720, to: 780, days: [0, 1, 2, 3, 4, 5, 6] },
  { id: 5, name: 'Actividad 3', from: 780, to: 900, days: [1, 3] },
  { id: 6, name: 'Libre', from: 900, to: 960, days: [0, 1, 2, 3, 4] },
  { id: 7, name: 'Actividad 4', from: 960, to: 1080, days: [0, 2, 4] },
  { id: 8, name: 'Estudio', from: 1080, to: 1260, days: [0, 1, 2, 3, 4] },
  { id: 9, name: 'Descanso', from: 1260, to: 1410, days: [0, 1, 2, 3, 4, 5, 6] },
];

// ---------- Componentes reutilizables ----------
function Hand({ size, deg, len, w, color, top }) {
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: size, height: size, transform: [{ rotate: `${deg}deg` }] }}>
      <View style={{ position: 'absolute', left: size / 2 - w / 2, top: top !== undefined ? top : size / 2 - len, width: w, height: len, backgroundColor: color, borderRadius: w }} />
    </View>
  );
}

function AnalogClock({ sec, size = 240 }) {
  const inner = size - 10;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.field, borderWidth: 5, borderColor: C.accent }}>
      {[...Array(12).keys()].map((i) => (
        <Hand key={i} size={inner} deg={i * 30} len={i % 3 === 0 ? 16 : 8} w={i % 3 === 0 ? 4 : 2} color={C.text} top={8} />
      ))}
      <Hand size={inner} deg={((sec / 3600) % 12) * 30} len={inner * 0.25} w={7} color={C.text} />
      <Hand size={inner} deg={((sec / 60) % 60) * 6} len={inner * 0.38} w={4} color={C.text} />
      <Hand size={inner} deg={(sec % 60) * 6} len={inner * 0.42} w={2} color={C.red} />
      <View style={{ position: 'absolute', left: inner / 2 - 6, top: inner / 2 - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: C.accent }} />
    </View>
  );
}

const Label = ({ children }) => <Text style={s.label}>{children}</Text>;

function PrimaryButton({ title, onPress }) {
  return (
    <Pressable style={s.primaryBtn} onPress={onPress}>
      <Text style={s.primaryTxt}>{title}</Text>
    </Pressable>
  );
}

function Stepper({ value, max, step = 1, onChange }) {
  const up = () => onChange(value + step > max ? 0 : value + step);
  const down = () => onChange(value - step < 0 ? max - ((max + 1) % step === 0 ? step - 1 : 0) : value - step);
  return (
    <View style={{ alignItems: 'center' }}>
      <Pressable onPress={up} style={s.stepBtn}><Text style={s.stepTxt}>▲</Text></Pressable>
      <Text style={s.timeText}>{p2(value)}</Text>
      <Pressable onPress={down} style={s.stepBtn}><Text style={s.stepTxt}>▼</Text></Pressable>
    </View>
  );
}

function TimeField({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [h, setH] = useState(0);
  const [m, setM] = useState(0);
  return (
    <>
      <Pressable style={s.timeBox} onPress={() => { setH(Math.floor(value / 60)); setM(value % 60); setOpen(true); }}>
        <Text style={s.timeText}>{fmt(value)}</Text>
      </Pressable>
      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={s.modalBack}>
          <View style={s.modalCard}>
            <Text style={[s.label, { textAlign: 'center' }]}>Selecciona la hora</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginVertical: 12 }}>
              <Stepper value={h} max={23} onChange={setH} />
              <Text style={[s.timeText, { marginHorizontal: 12 }]}>:</Text>
              <Stepper value={m} max={59} step={5} onChange={setM} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <Pressable style={s.modalBtn} onPress={() => setOpen(false)}><Text style={s.link}>Cancelar</Text></Pressable>
              <Pressable style={s.modalBtn} onPress={() => { onChange(h * 60 + m); setOpen(false); }}><Text style={s.link}>Aceptar</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function DaysRow({ selected, onChange }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {DAYS.map((d, i) => {
        const on = selected.includes(i);
        return (
          <Pressable key={d} style={{ flex: 1, alignItems: 'center' }} onPress={() => onChange(on ? selected.filter((x) => x !== i) : [...selected, i])}>
            <View style={[s.check, on && { backgroundColor: C.accent, borderColor: C.accent }]}>
              {on ? <Text style={{ color: '#fff', fontWeight: '700' }}>✓</Text> : null}
            </View>
            <Text style={{ color: C.text, marginTop: 4, fontSize: 14 }}>{d}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ActivityFields({ name, setName, from, setFrom, to, setTo, days, setDays }) {
  return (
    <>
      <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Nombre de la actividad" placeholderTextColor={C.muted} />
      <Label>Desde:</Label>
      <TimeField value={from} onChange={setFrom} />
      <Label>Hasta:</Label>
      <TimeField value={to} onChange={setTo} />
      <Label>Repetir:</Label>
      <DaysRow selected={days} onChange={setDays} />
    </>
  );
}

function Calendar({ selected, onSelect }) {
  const [cur, setCur] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });
  const offset = (new Date(cur.y, cur.m, 1).getDay() + 6) % 7; // semana empieza en lunes
  const total = new Date(cur.y, cur.m + 1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  const move = (d) => setCur((c) => { const n = new Date(c.y, c.m + d, 1); return { y: n.getFullYear(), m: n.getMonth() }; });
  return (
    <View style={s.calendar}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Pressable onPress={() => move(-1)} style={s.stepBtn}><Text style={s.stepTxt}>‹</Text></Pressable>
        <Text style={{ color: C.text, fontSize: 18, fontWeight: '700' }}>{MONTHS[cur.m]} {cur.y}</Text>
        <Pressable onPress={() => move(1)} style={s.stepBtn}><Text style={s.stepTxt}>›</Text></Pressable>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {DAYS.map((d) => <Text key={d} style={s.calHead}>{d}</Text>)}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={{ flexDirection: 'row' }}>
          {r.map((d, ci) => {
            const key = d ? `${cur.y}-${cur.m + 1}-${d}` : null;
            const on = key && selected === key;
            return (
              <Pressable key={ci} disabled={!d} style={s.calCell} onPress={() => onSelect(key)}>
                <View style={[s.calDay, on && { backgroundColor: C.accent }]}>
                  <Text style={{ color: C.text }}>{d || ''}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// ---------- Pantallas ----------
function Inicio({ repo }) {
  useRepository(repo);
  const [now, setNow] = useState(nowSec());
  useEffect(() => { const t = setInterval(() => setNow(nowSec()), 1000); return () => clearInterval(t); }, []);
  const current = repo.findCurrent(now);
  const next = repo.findNext(now);
  return (
    <ScrollView contentContainerStyle={{ alignItems: 'center', padding: 24 }}>
      <AnalogClock sec={now} />
      <Text style={{ color: C.muted, marginTop: 20 }}>Tiempo restante</Text>
      <Text style={{ color: C.text, fontSize: 46, fontWeight: '700', fontFamily: MONO }}>{current ? fmtHms(current.to * 60 - now) : '--:--:--'}</Text>
      <View style={[s.status, { backgroundColor: C.green, marginTop: 24 }]}>
        <Text style={{ color: '#03140A', fontSize: 14 }}>Actividad actual</Text>
        <Text style={{ color: '#03140A', fontSize: 28, fontWeight: '700' }}>{current ? current.name : 'Sin actividad'}</Text>
      </View>
      <View style={[s.status, { backgroundColor: C.red, marginTop: 16 }]}>
        <Text style={{ color: '#fff', fontSize: 14 }}>Próxima actividad</Text>
        <Text style={{ color: '#fff', fontSize: 28, fontWeight: '700' }}>{next ? next.name : 'Sin más actividades hoy'}</Text>
      </View>
    </ScrollView>
  );
}

function Programar({ onSave }) {
  const [name, setName] = useState('');
  const [from, setFrom] = useState(480);
  const [to, setTo] = useState(540);
  const [days, setDays] = useState([]);
  return (
    <ScrollView contentContainerStyle={{ padding: 24 }}>
      <ActivityFields {...{ name, setName, from, setFrom, to, setTo, days, setDays }} />
      <View style={{ height: 20 }} />
      <PrimaryButton title="Guardar actividad" onPress={() => onSave(name, from, to, days)} />
    </ScrollView>
  );
}

function Evento({ onSave }) {
  const [name, setName] = useState('');
  const [from, setFrom] = useState(600);
  const [to, setTo] = useState(720);
  const [date, setDate] = useState(null);
  const save = () => {
    if (!name.trim()) return Alert.alert('Escribe el nombre del evento');
    if (!date) return Alert.alert('Selecciona la fecha del evento');
    if (to <= from) return Alert.alert('La hora final debe ser mayor que la inicial');
    onSave({ name: name.trim(), date, from, to });
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 24 }}>
      <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Nombre del evento" placeholderTextColor={C.muted} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View><Label>Desde:</Label><TimeField value={from} onChange={setFrom} /></View>
        <View><Label>Hasta:</Label><TimeField value={to} onChange={setTo} /></View>
      </View>
      <Label>Fecha del evento:</Label>
      <Calendar selected={date} onSelect={setDate} />
      <View style={{ height: 16 }} />
      <PrimaryButton title="Guardar evento" onPress={save} />
    </ScrollView>
  );
}

function Gestion({ acts, onOpen, onAdd }) {
  return (
    <View style={{ flex: 1, paddingHorizontal: 20 }}>
      <Text style={[s.label, { fontWeight: '700', fontSize: 20, marginVertical: 8 }]}>Lista de actividades</Text>
      <FlatList
        data={[...acts].sort((a, b) => a.from - b.from)}
        keyExtractor={(a) => String(a.id)}
        contentContainerStyle={{ paddingBottom: 100 }}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        renderItem={({ item }) => (
          <Pressable style={s.actCard} onPress={() => onOpen(item.id)}>
            <View style={s.actTimes}>
              <Text style={{ color: C.text, fontSize: 20, fontWeight: '700' }}>{fmt(item.from)}</Text>
              <Text style={{ color: C.muted, fontSize: 20 }}>{fmt(item.to)}</Text>
            </View>
            <View style={{ width: 1, height: '80%', backgroundColor: C.border }} />
            <Text style={{ flex: 1, color: C.text, fontSize: 24, fontWeight: '700', paddingLeft: 20 }}>{item.name}</Text>
          </Pressable>
        )}
      />
      <Pressable style={s.fab} onPress={onAdd}><Text style={{ color: '#fff', fontSize: 32, marginTop: -2 }}>+</Text></Pressable>
    </View>
  );
}

function Editor({ act, onDelete, onSave }) {
  const [name, setName] = useState(act.name);
  const [from, setFrom] = useState(act.from);
  const [to, setTo] = useState(act.to);
  const [days, setDays] = useState(act.days);
  const save = () => onSave(name, from, to, days);
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 24 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Pressable onPress={onDelete} style={s.iconBtn}><Text style={{ fontSize: 24, color: C.red }}>🗑</Text></Pressable>
        <Text style={{ color: C.text, fontSize: 22, fontWeight: '700' }}>Editar actividad</Text>
        <Pressable onPress={save} style={s.iconBtn}><Text style={{ fontSize: 24, color: C.text }}>✎</Text></Pressable>
      </View>
      <ActivityFields {...{ name, setName, from, setFrom, to, setTo, days, setDays }} />
      <View style={{ height: 20 }} />
      <PrimaryButton title="Guardar cambios" onPress={save} />
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

// ---------- App + navegación ----------
const MENU = [
  ['inicio', 'Inicio'], ['programar', 'Programar actividad'],
  ['evento', 'Programar evento'], ['gestion', 'Gestión de actividades'],
];
const TITLES = { inicio: 'Inicio', programar: 'Programar actividad', evento: 'Programar evento', gestion: 'Gestión de actividades' };

export default function App() {
  const [repo] = useState(() => new ActivityRepository(INITIAL));
  const [eventRepo] = useState(() => new EventRepository());
  const acts = useRepository(repo);
  const [screen, setScreen] = useState({ name: 'inicio' });
  const [menu, setMenu] = useState(false);
  const go = (name, id) => setScreen({ name, id });

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (menu) { setMenu(false); return true; }
      if (screen.name !== 'inicio') { go('inicio'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [menu, screen]);

  const valid = (name, from, to) => {
    if (!name.trim()) { Alert.alert('Escribe el nombre'); return false; }
    if (to <= from) { Alert.alert('La hora final debe ser mayor que la inicial'); return false; }
    return true;
  };
  const editing = screen.name === 'editor' ? repo.findById(screen.id) : null;

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      {screen.name !== 'editor' && (
        <View style={s.topBar}>
          <Pressable onPress={() => setMenu(true)} style={s.iconBtn}><Text style={{ fontSize: 28, color: C.text }}>☰</Text></Pressable>
          <Text style={s.topTitle}>{TITLES[screen.name]}</Text>
        </View>
      )}

      <View style={{ flex: 1 }}>
        {screen.name === 'inicio' && <Inicio repo={repo} />}
        {screen.name === 'programar' && (
          <Programar onSave={(name, from, to, days) => {
            if (!valid(name, from, to)) return;
            repo.save({ name: name.trim(), from, to, days });
            go('gestion');
          }} />
        )}
        {screen.name === 'evento' && (
          <Evento onSave={(ev) => {
            eventRepo.save(ev);
            const [y, m, d] = ev.date.split('-');
            Alert.alert(`Evento guardado: ${ev.name} · ${p2(d)}/${p2(m)}/${y} ${fmt(ev.from)}-${fmt(ev.to)}`);
            go('inicio');
          }} />
        )}
        {screen.name === 'gestion' && <Gestion acts={acts} onOpen={(id) => go('editor', id)} onAdd={() => go('programar')} />}
        {screen.name === 'editor' && (editing ? (
          <Editor
            key={editing.id}
            act={editing}
            onDelete={() => { repo.deleteById(editing.id); go('gestion'); }}
            onSave={(name, from, to, days) => {
              if (!valid(name, from, to)) return;
              repo.save({ ...editing, name: name.trim(), from, to, days });
              go('gestion');
            }}
          />
        ) : <Text style={{ color: C.muted, padding: 24 }}>Actividad no encontrada</Text>)}
      </View>

      <Modal transparent visible={menu} animationType="fade" onRequestClose={() => setMenu(false)}>
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={s.drawer}>
            <Text style={{ color: C.text, fontSize: 26, fontWeight: '700', padding: 24 }}>Mi día</Text>
            {MENU.map(([k, label]) => (
              <Pressable key={k} style={[s.drawerItem, screen.name === k && { backgroundColor: C.accent }]} onPress={() => { go(k); setMenu(false); }}>
                <Text style={{ color: screen.name === k ? '#fff' : C.text, fontSize: 16 }}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} onPress={() => setMenu(false)} />
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 50 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, height: 56 },
  topTitle: { color: C.text, fontSize: 22, fontWeight: '700', marginLeft: 8 },
  iconBtn: { padding: 10 },
  label: { color: C.muted, fontSize: 18, marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: C.field, borderColor: C.border, borderWidth: 1, borderRadius: 18, color: C.text, fontSize: 18, paddingHorizontal: 18, paddingVertical: 14 },
  timeBox: { alignSelf: 'flex-start', backgroundColor: C.field, borderColor: C.border, borderWidth: 1, borderRadius: 16, paddingHorizontal: 28, paddingVertical: 12 },
  timeText: { color: C.text, fontSize: 36, fontWeight: '700', fontFamily: MONO },
  check: { width: 28, height: 28, borderRadius: 6, borderWidth: 2, borderColor: C.border, backgroundColor: C.field, alignItems: 'center', justifyContent: 'center' },
  primaryBtn: { backgroundColor: C.accent, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  primaryTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },
  status: { width: '100%', borderRadius: 22, paddingHorizontal: 22, paddingVertical: 18 },
  modalBack: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 32 },
  modalCard: { backgroundColor: C.card, borderRadius: 24, padding: 20 },
  modalBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  link: { color: '#9DB2FF', fontSize: 16, fontWeight: '600' },
  stepBtn: { paddingHorizontal: 14, paddingVertical: 6 },
  stepTxt: { color: C.muted, fontSize: 22 },
  calendar: { backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 20, padding: 12 },
  calHead: { flex: 1, textAlign: 'center', color: C.muted, fontWeight: '700', paddingVertical: 6 },
  calCell: { flex: 1, alignItems: 'center', paddingVertical: 3 },
  calDay: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  actCard: { flexDirection: 'row', alignItems: 'center', height: 92, borderRadius: 18, backgroundColor: C.card, borderColor: C.border, borderWidth: 1 },
  actTimes: { width: 104, alignItems: 'center' },
  fab: { position: 'absolute', right: 24, bottom: 24, width: 60, height: 60, borderRadius: 30, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  drawer: { width: 290, backgroundColor: C.field, paddingTop: 40 },
  drawerItem: { marginHorizontal: 12, marginBottom: 4, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 28 },
});