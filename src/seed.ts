import type { Product, Lot, Settings, Supplier } from './types'

// ยาตัวอย่างสำหรับทดลอง UX — lot/ราคา/บาร์โค้ดสมมุติทั้งหมด ห้ามใช้อ้างอิงจริง
// (Phase 0 DoD: ระหว่างทดลองหน้างานให้แทนที่ด้วยรายการจริงของร้าน ~50 SKU)

const P = (
  sku: string,
  name: string,
  genericName: string,
  legalCategory: Product['legalCategory'],
  baseUnit: string,
  sellingPrice: number,
  barcode: string,
  defaultLabelInstruction: string,
  warningText?: string,
  isDrug = true,
): Product => ({ id: 'p-' + sku, sku, name, genericName, isDrug, legalCategory, baseUnit, sellingPrice, barcode, defaultLabelInstruction, warningText })

const BASE_PRODUCTS: Product[] = [
  P('MED-001', 'Paracap 500', 'paracetamol 500 mg', 'HOUSEHOLD', 'เม็ด', 1.0, '8850001000019', 'ครั้งละ 1-2 เม็ด ทุก 4-6 ชม. เวลาปวด/มีไข้ ไม่เกินวันละ 8 เม็ด', 'ห้ามกินติดต่อกันเกิน 5 วัน'),
  P('MED-002', 'Ibromed 400', 'ibuprofen 400 mg', 'DANGEROUS', 'เม็ด', 3.0, '8850001000026', 'ครั้งละ 1 เม็ด วันละ 3 ครั้ง หลังอาหารทันที', 'ระคายกระเพาะ — กินหลังอาหารทันที ห้ามใช้ในผู้ป่วยโรคไต/แผลกระเพาะ'),
  P('MED-003', 'Amoxcap 500', 'amoxicillin 500 mg', 'DANGEROUS', 'แคปซูล', 4.0, '8850001000033', 'ครั้งละ 1 แคปซูล วันละ 3 ครั้ง หลังอาหาร กินติดต่อกันจนหมด', 'แพ้ penicillin ห้ามใช้'),
  P('MED-004', 'Amoksiklav 625', 'amoxicillin/clavulanate 625 mg', 'DANGEROUS', 'เม็ด', 18.0, '8850001000040', 'ครั้งละ 1 เม็ด วันละ 2 ครั้ง เช้า-เย็น หลังอาหาร จนหมด', 'แพ้ penicillin ห้ามใช้'),
  P('MED-005', 'Omep 20', 'omeprazole 20 mg', 'DANGEROUS', 'แคปซูล', 5.0, '8850001000057', 'ครั้งละ 1 แคปซูล วันละ 1 ครั้ง ก่อนอาหารเช้า 30 นาที'),
  P('MED-006', 'Zyrtec-G 10', 'cetirizine 10 mg', 'DANGEROUS', 'เม็ด', 3.0, '8850001000064', 'ครั้งละ 1 เม็ด วันละ 1 ครั้ง ก่อนนอน', 'อาจง่วงซึม เลี่ยงขับรถ/งานเครื่องจักร'),
  P('MED-007', 'Lorat 10', 'loratadine 10 mg', 'NON_DANGEROUS', 'เม็ด', 3.0, '8850001000071', 'ครั้งละ 1 เม็ด วันละ 1 ครั้ง'),
  P('MED-008', 'CPM 4', 'chlorpheniramine 4 mg', 'HOUSEHOLD', 'เม็ด', 0.5, '8850001000088', 'ครั้งละ 1 เม็ด วันละ 3 ครั้ง หลังอาหาร', 'ง่วงซึม เลี่ยงขับรถ'),
  P('MED-009', 'Dextro 15', 'dextromethorphan 15 mg', 'DANGEROUS', 'เม็ด', 1.5, '8850001000095', 'ครั้งละ 1 เม็ด วันละ 3 ครั้ง เวลาไอแห้ง', 'ไม่ใช้ในเด็กอายุต่ำกว่า 6 ปี'),
  P('MED-010', 'ไกวเฟน ไซรัป 60 มล.', 'guaifenesin syrup', 'NON_DANGEROUS', 'ขวด', 35.0, '8850001000101', 'ครั้งละ 1-2 ช้อนชา วันละ 3-4 ครั้ง เวลาไอมีเสมหะ'),
  P('MED-011', 'ผงเกลือแร่ ORS', 'oral rehydration salts', 'HOUSEHOLD', 'ซอง', 7.0, '8850001000118', 'ละลายน้ำสะอาด 250 มล. จิบบ่อย ๆ เวลาท้องเสีย'),
  P('MED-012', 'Norflox 400', 'norfloxacin 400 mg', 'DANGEROUS', 'เม็ด', 5.0, '8850001000125', 'ครั้งละ 1 เม็ด วันละ 2 ครั้ง ก่อนอาหาร 1 ชม. จนหมด', 'งดนม/ยาลดกรดพร้อมยา — ห้ามใช้ในเด็ก/หญิงตั้งครรภ์'),
  P('MED-013', 'Azimed 250', 'azithromycin 250 mg', 'DANGEROUS', 'แคปซูล', 25.0, '8850001000132', 'วันแรก 2 แคปซูลครั้งเดียว ต่อไปวันละ 1 แคปซูล อีก 4 วัน'),
  P('MED-014', 'Metfor 500', 'metformin 500 mg', 'DANGEROUS', 'เม็ด', 1.5, '8850001000149', 'ครั้งละ 1 เม็ด วันละ 2 ครั้ง พร้อมอาหารเช้า-เย็น'),
  P('MED-015', 'Amlod 5', 'amlodipine 5 mg', 'DANGEROUS', 'เม็ด', 2.0, '8850001000156', 'ครั้งละ 1 เม็ด วันละ 1 ครั้ง เวลาเดิมทุกวัน'),
  P('MED-016', 'Losart 50', 'losartan 50 mg', 'DANGEROUS', 'เม็ด', 3.5, '8850001000163', 'ครั้งละ 1 เม็ด วันละ 1 ครั้ง เวลาเดิมทุกวัน'),
  P('MED-017', 'Simvas 20', 'simvastatin 20 mg', 'DANGEROUS', 'เม็ด', 2.5, '8850001000170', 'ครั้งละ 1 เม็ด วันละ 1 ครั้ง ก่อนนอน', 'ปวดกล้ามเนื้อผิดปกติให้หยุดยาและพบแพทย์'),
  P('MED-018', 'Ventolin Inhaler', 'salbutamol inhaler 100 mcg', 'DANGEROUS', 'หลอด', 180.0, '8850001000187', 'พ่น 1-2 ครั้ง เมื่อมีอาการหอบ ห่างกันอย่างน้อย 4 ชม.'),
  P('MED-019', 'Betnovate cream 5 g', 'betamethasone valerate cream', 'DANGEROUS', 'หลอด', 45.0, '8850001000194', 'ทาบาง ๆ บริเวณผื่น วันละ 2 ครั้ง เช้า-เย็น', 'ห้ามทาบริเวณใบหน้า/ผิวบางติดต่อกันนาน'),
  P('MED-020', 'Clotrima cream 10 g', 'clotrimazole cream 1%', 'NON_DANGEROUS', 'หลอด', 35.0, '8850001000200', 'ทาบริเวณที่เป็นเชื้อรา วันละ 2 ครั้ง ต่อเนื่อง 2-4 สัปดาห์'),
  P('MED-021', 'เบตาดีน 15 มล.', 'povidone-iodine solution', 'HOUSEHOLD', 'ขวด', 25.0, '8850001000217', 'ใช้ทาแผลสด วันละ 2-3 ครั้ง'),
  P('SUP-001', 'Vitamin C 500', 'ascorbic acid 500 mg', 'NON_DANGEROUS', 'เม็ด', 1.5, '8850001000224', 'ครั้งละ 1 เม็ด วันละ 1 ครั้ง หลังอาหาร'),
  P('GEN-001', 'แอลกอฮอล์ 70% 60 มล.', 'alcohol 70%', 'HOUSEHOLD', 'ขวด', 20.0, '8850001000231', 'ใช้ทำความสะอาดรอบแผล (ห้ามเทลงแผลสด)', undefined, false),
  P('GEN-002', 'ผ้าก๊อซปิดแผล 2x2"', 'sterile gauze', 'HOUSEHOLD', 'ซอง', 10.0, '8850001000248', 'ใช้ปิดแผลหลังทำความสะอาด', undefined, false),
]

function futureDate(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

const L = (productId: string, lotNo: string, days: number, unitCost: number, qtyOnHand: number): Lot => ({
  id: 'l-' + productId + '-' + lotNo,
  productId,
  lotNo,
  expDate: futureDate(days),
  unitCost,
  qtyOnHand,
})

export const SEED_LOTS: Lot[] = [
  L('p-MED-001', 'PC2601', 420, 0.45, 480),
  L('p-MED-001', 'PC2513', 60, 0.42, 120), // ใกล้หมดอายุ — ต้องถูกหยิบก่อน (FEFO)
  L('p-MED-002', 'IB2603', 380, 1.6, 200),
  L('p-MED-003', 'AMX2026A', 300, 2.1, 300),
  L('p-MED-003', 'AMX2025C', 45, 1.9, 60), // ใกล้หมดอายุ
  L('p-MED-004', 'AKV2026B', 350, 11.0, 90),
  L('p-MED-005', 'OMP2607', 500, 2.2, 240),
  L('p-MED-006', 'CTZ2605', 400, 1.1, 300),
  L('p-MED-007', 'LRT2604', 330, 1.2, 200),
  L('p-MED-008', 'CPM2609', 550, 0.15, 800),
  L('p-MED-009', 'DXM2602', 250, 0.6, 300),
  L('p-MED-010', 'GF2603', 200, 18.0, 24),
  L('p-MED-011', 'ORS2605', 300, 3.0, 100),
  L('p-MED-012', 'NFX2601', 280, 2.4, 150),
  L('p-MED-013', 'AZI2602', 320, 14.0, 60),
  L('p-MED-014', 'MET2608', 480, 0.6, 500),
  L('p-MED-015', 'AML2607', 460, 0.8, 400),
  L('p-MED-016', 'LST2606', 440, 1.7, 300),
  L('p-MED-017', 'SMV2605', 420, 1.1, 300),
  L('p-MED-018', 'VEN2604', 360, 120.0, 12),
  L('p-MED-019', 'BTN2603', 25, 28.0, 8), // ใกล้หมดอายุมาก
  L('p-MED-020', 'CLT2605', 380, 20.0, 15),
  L('p-MED-021', 'BTD2607', 500, 14.0, 30),
  L('p-SUP-001', 'VTC2606', 400, 0.7, 500),
  L('p-GEN-001', 'ALC2609', 600, 11.0, 40),
  L('p-GEN-002', 'GAU2610', 700, 5.0, 4), // สต็อกต่ำ
]

// ผู้จำหน่ายสมมุติทั้งหมด
export const SEED_SUPPLIERS: Supplier[] = [
  { id: 's-001', code: 'SUP-001', name: 'บจก. ตัวอย่างเภสัช (เดโม)', contactName: 'คุณสมชาย', phone: '02-000-0001', address: 'กรุงเทพฯ', taxId: '0100000000001', licenseNo: '', paymentTermDays: 30, active: true },
  { id: 's-002', code: 'SUP-002', name: 'หจก. เหนือเวชภัณฑ์ (เดโม)', contactName: 'คุณวิไล', phone: '053-000-002', address: 'เชียงใหม่', taxId: '0500000000002', licenseNo: '', paymentTermDays: 15, active: true },
  { id: 's-003', code: 'SUP-003', name: 'ร้านขายส่งยาตัวอย่าง (เดโม)', contactName: 'คุณประเสริฐ', phone: '053-000-003', address: 'แม่ฮ่องสอน', taxId: '0580000000003', licenseNo: '', paymentTermDays: 0, active: true },
]

// จุดสั่งซื้อตัวอย่าง: 20% ของสต็อกตั้งต้น (ขั้นต่ำ 10) · เสนอสั่งครั้งละ ~60% ของสต็อกตั้งต้น
export const SEED_PRODUCTS: Product[] = BASE_PRODUCTS.map((p, i) => {
  const stock = SEED_LOTS.filter((l) => l.productId === p.id).reduce((s, l) => s + l.qtyOnHand, 0)
  return {
    ...p,
    reorderPoint: Math.max(10, Math.ceil(stock * 0.2)),
    reorderQty: Math.max(20, Math.ceil(stock * 0.6)),
    preferredSupplierId: SEED_SUPPLIERS[i % SEED_SUPPLIERS.length].id,
  }
})

export const SEED_SETTINGS: Settings = {
  storeName: 'ร้านยาตัวอย่าง (เดโม)',
  storeAddress: '123 ถ.ตัวอย่าง ต.เวียงใต้ อ.ปาย จ.แม่ฮ่องสอน 58130',
  storePhone: '053-000-000',
  licenseNo: 'มส 0/2569 (ตัวอย่าง)',
  branchCode: 'PAI01',
  pharmacistName: 'ภก.ตัวอย่าง ใจดี',
  pharmacistLicenseNo: 'ภ.00000',
  expiryWarnDays: 90,
  lowStockMin: 10,
}
