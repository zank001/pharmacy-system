# 💊 ระบบจัดการร้านยาครบวงจร (Pharmacy Management System)

ระบบจัดการร้านขายยาแผนปัจจุบัน (ขย.1) สำหรับร้านยาไทย — ออกแบบให้ครอบคลุมทั้ง
การปฏิบัติงานตามมาตรฐาน **GPP ของสภาเภสัชกรรม / กฎหมายยาไทย** และด้านเทคนิค
ที่ขยายจากร้านเดียวไปเป็น SaaS multi-tenant ได้

> Repo นี้แยกเป็นอิสระจากระบบเอกสารคุณภาพ (QMR) ใน
> [`my-web-app`](https://github.com/zank001/my-web-app) — เป็นบ้านของระบบร้านยาโดยเฉพาะ

## 📐 เอกสารออกแบบ (Design Docs)

ชุดเอกสารออกแบบฉบับเต็มอยู่ที่ [`docs/`](./docs/README.md):

| # | เอกสาร | เนื้อหาโดยย่อ |
|---|---|---|
| 01 | [สถาปัตยกรรม + Deployment](./docs/01-architecture.md) | Modular Monolith (FastAPI), multi-tenant RLS, offline-tolerant POS, PDPA |
| 02 | [Database Schema](./docs/02-database-schema.md) | DDL PostgreSQL 16 ครบ 40 ตาราง (canonical) |
| 03 | [โมดูล + API Spec](./docs/03-modules-api.md) | POS, Inventory FEFO, Patient/CDS, e-Prescription/e-Referral, Compliance, CRM, Dashboard |
| 04 | [DDI/CDS Engine](./docs/04-ddi-engine.md) | Rule-engine-first + ML advisory + antibiogram/AMR stewardship |
| 05 | [GPP + รายงาน ขย.](./docs/05-gpp-compliance.md) | บัญชี ข.ย.9–13, ยาควบคุม, วงจรใบอนุญาต, PDPA |
| 06 | [Roadmap](./docs/06-roadmap.md) | Phase 0 prototype → MVP → Clinical & Compliance → Growth → SaaS |

## 🗺️ สถานะปัจจุบัน

- [x] เอกสารออกแบบครบชุด (ผ่านการตรวจสอบความสอดคล้อง/กฎหมาย/ความครบถ้วนแล้ว)
- [ ] **Phase 0** — เว็บ prototype (Vite + React + localStorage) ที่ root ของ repo นี้
      → deploy ขึ้น GitHub Pages: `zank001.github.io/pharmacy-system/`
  - 📊 **ภาพรวมบริหาร** — ยอดขาย/กำไรขั้นต้น วันนี้-เดือนนี้, มูลค่าคลัง, สินค้าขายดี, สิ่งที่ต้องจัดการ
  - 🛒 **ขายหน้าร้าน (POS)** — ค้นหา/ยิงบาร์โค้ด, ตัดสต็อก FEFO, ใบเสร็จ 80mm + ฉลากยา, ยกเลิกบิล
  - 📦 **คลังสินค้า** — คงเหลือราย lot/วันหมดอายุ, ทะเบียนสินค้า, นับ/ปรับยอด, ตัดจำหน่าย, stock card
  - 🚚 **จัดซื้อ** — ผู้จำหน่าย, แนะนำสั่งซื้อตามจุดสั่งซื้อ, ใบสั่งซื้อ (PO), รับของตาม PO/รับตรง (ใบรับของ)
- [ ] **Phase 1** — MVP ร้านเดียว: FastAPI + PostgreSQL จริง (`frontend/` + `backend/`)
- [ ] **Phase 2** — Clinical & Compliance: DDI/CDS, บัญชียาควบคุม, รายงาน ขย.
- [ ] **Phase 3** — Growth: CRM, dashboard, multi-branch, e-prescription
- [ ] **Phase 4** — SaaS + antibiogram decision support + ML alert ranking

รายละเอียดแต่ละเฟส เกณฑ์ผ่าน (Definition of Done) และ decision gates อยู่ใน
[docs/06-roadmap.md](./docs/06-roadmap.md)

## 🛠️ เทคโนโลยี (ค่าคงที่ของโปรเจกต์)

React 19 + TypeScript + Vite + Tailwind CSS v4 · Python 3.12 + FastAPI + SQLAlchemy 2.x
· PostgreSQL 16 (RLS multi-tenant) · Redis 7 + Celery · Modular Monolith

> ⚠️ ข้อเท็จจริงด้านกฎหมาย (เลขแบบฟอร์ม ข.ย., รอบรายงาน ฯลฯ) ที่ยังไม่ได้ยืนยันกับประกาศ
> ฉบับล่าสุดติดธง ⚠️ ไว้ในเอกสารทุกจุด — รายการที่ต้อง resolve ก่อนใช้จริงอยู่ที่
> [docs/05-gpp-compliance.md §9](./docs/05-gpp-compliance.md)
