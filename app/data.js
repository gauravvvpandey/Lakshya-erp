export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const money = (x) => "₹" + Number(x).toLocaleString("en-IN");
export const fmt = (d) =>
  d ? new Date(d + "T12:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }) : "Not recorded";
export function months(m) {
  return Array.from({ length: 6 }, (_, i) => {
    let d = new Date(m + "-01T00:00Z");
    d.setUTCMonth(d.getUTCMonth() + i - 5);
    return d.toISOString().slice(0, 7);
  });
}
export function derive(history) {
  let students = Object.create(null),
    batches = Object.create(null),
    sessions = Object.create(null),
    fees = [],
    expenses = [],
    tests = [],
    hw = [],
    voids = new Set(
      history.filter((e) => e.kind === "Void").map((e) => e.target),
    );
  history.forEach((e, i) => {
    e = { ...e, seq: i + 1 };
    if (e.kind === "Edit") {
      const {entity,target,patch} = e;
      if (entity === "Batch" && batches[target]) {
        const old = batches[target];
        delete batches[target];
        batches[patch.name] = {...old,...patch};
        for (const id of Object.keys(students))
          if (students[id].batch===target) students[id]={...students[id],batch:patch.name};
      }
      if (entity === "Attendance" && sessions[target]) {
        sessions[target]={...sessions[target],marks:{...sessions[target].marks,...patch.marks}};
      }
      const revise = list => list.map(r=>r.seq===target?{...r,...patch,...(entity==="Exam"?{scores:{...r.scores,...patch.scores}}:{})}:r);
      if (entity==="Payment") fees=revise(fees);
      if (entity==="Expense") expenses=revise(expenses);
      if (entity==="Exam") tests=revise(tests);
      if (entity==="Homework") hw=revise(hw);
    }
    if (e.kind === "Delete") {
      const { entity, target, student } = e;
      if (entity === "Batch") {
        delete batches[target];
        for (const id of Object.keys(students)) {
          if (students[id].batch === target) students[id] = { ...students[id], batch: "" };
        }
      }
      if (entity === "Attendance") {
        if (!student) delete sessions[target];
        else if (sessions[target]) {
          const marks = { ...sessions[target].marks }, delivery = { ...sessions[target].delivery };
          delete marks[student]; delete delivery[student];
          if (!Object.keys(marks).length) delete sessions[target];
          else sessions[target] = { ...sessions[target], marks, delivery };
        }
      }
      if (entity === "Payment") fees = fees.filter(f => f.seq !== target);
      if (entity === "Expense") expenses = expenses.filter(f => f.seq !== target);
      if (entity === "Exam") {
        if (!student) tests = tests.filter(f => f.seq !== target);
        else tests = tests.flatMap(f => {
          if (f.seq !== target) return [f];
          const scores = { ...f.scores }, delivery = { ...f.delivery };
          delete scores[student]; delete delivery[student];
          const ids = (f.ids || Object.keys(f.scores)).filter(id => id !== student);
          return ids.length ? [{ ...f, scores, delivery, ids }] : [];
        });
      }
      if (entity === "Homework") hw = hw.filter(f => f.seq !== target);
    }
    if (e.kind === "Student") students[e.id] = e;
    if (e.kind === "RosterImport") for(const student of e.students||[]) students[student.id]={...student,seq:e.seq};
    if (e.kind === "Batch") batches[e.name] = e;
    if (e.kind === "Attendance")
      sessions[e.date] = {
        ...e,
        marks: { ...sessions[e.date]?.marks, ...e.marks },
      };
    if (e.kind === "Payment") fees.push({ ...e, voided: voids.has(e.seq) });
    if (e.kind === "Expense" && !voids.has(e.seq)) expenses.push(e);
    if (e.kind === "Exam") tests.push(e);
    if (e.kind === "Homework") hw.push(e);
  });
  // Deletion is an auditable Student snapshot, not a destructive database edit.
  // The latest snapshot controls visibility; restoring it brings back linked history.
  const allStudents = Object.values(students);
  const deletedStudents = allStudents.filter(s => s.deleted === true);
  const deleted = new Set(deletedStudents.map(s => s.id));
  if (deleted.size) {
    fees = fees.filter(f => !deleted.has(f.student));
    sessions = Object.fromEntries(Object.entries(sessions).flatMap(([date, e]) => {
      const marks = Object.fromEntries(Object.entries(e.marks || {}).filter(([id]) => !deleted.has(id)));
      if (!Object.keys(marks).length) return [];
      const delivery = e.delivery && Object.fromEntries(Object.entries(e.delivery).filter(([id]) => !deleted.has(id)));
      return [[date, { ...e, marks, ...(delivery ? { delivery } : {}) }]];
    }));
    const visibleAssignments = list => list.flatMap(e => {
      const oldIds = e.ids || (e.scores ? Object.keys(e.scores) : null);
      if (!oldIds) return [e];
      const ids = oldIds.filter(id => !deleted.has(id));
      if (oldIds.length && !ids.length) return [];
      const scores = e.scores && Object.fromEntries(Object.entries(e.scores).filter(([id]) => !deleted.has(id)));
      const delivery = e.delivery && Object.fromEntries(Object.entries(e.delivery).filter(([id]) => !deleted.has(id)));
      return [{ ...e, ids, ...(scores ? { scores } : {}), ...(delivery ? { delivery } : {}) }];
    });
    tests = visibleAssignments(tests);
    hw = visibleAssignments(hw);
  }
  return {
    reservedId: nextStudentId(allStudents, history.filter(e => e.kind === "ReservedId")),
    students: allStudents.filter(s => !deleted.has(s.id)),
    deletedStudents,
    batches: Object.values(batches),
    sessions,
    fees,
    expenses,
    tests,
    hw,
  };
}

// Student IDs remain reserved even while a record is in Deleted students.
export function nextStudentId(visible, deleted = []) {
  const max = [...visible, ...deleted].reduce((n, s) => {
    const match = /^SB(\d+)$/.exec(s.id);
    return match ? Math.max(n, Number(match[1])) : n;
  }, 0);
  return "SB" + String(max + 1).padStart(4, "0");
}
export function studentVisibilityEvent(student, deleting) {
  const {seq, stamp, recordedBy, recordAction, deleted, mutationId, mutationHash, mutationSlot, ...fields} = student;
  return { ...fields, kind:"Student", deleted:deleting, recordAction:deleting?"Deleted student":"Restored student" };
}

// Preserve stable record references while returning only the current operational
// state to the secondary admin; historical versions and audit data stay server-side.
export function operationalHistory(history) {
  const view = derive(history);
  const rows = history.map(() => ({ kind: "Hidden" }));
  const active = [...view.students, ...view.batches, ...Object.values(view.sessions),
    ...view.fees.filter(f => !f.voided), ...view.expenses, ...view.tests, ...view.hw];
  for (const row of active) {
    const {seq, recordedBy, recordAction, stamp, deleted, reason, mutationId, mutationHash, mutationSlot, ...fields} = row;
    if (seq && row.kind==="Student" && history[seq-1]?.kind==="RosterImport") {
      if(rows[seq-1].kind!=="RosterImport")rows[seq-1]={kind:"RosterImport",students:[]};
      rows[seq-1].students.push(fields);
    } else if (seq) rows[seq - 1] = fields;
  }
  const max = [...view.students, ...view.deletedStudents].reduce((n,s) => Math.max(n, Number(/^SB(\d+)$/.exec(s.id)?.[1] || 0)),0);
  const spare = rows.findIndex(e => e.kind === "Hidden");
  if (spare !== -1 && max) rows[spare] = { kind: "ReservedId", id: "SB"+String(max).padStart(4,"0") };
  return rows;
}
