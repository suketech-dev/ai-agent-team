/**
 * แปลงค่ามิลลิวินาทีเป็นข้อความแสดงระยะเวลาแบบสั้น
 * @param ms - จำนวนมิลลิวินาทีที่ต้องการแปลง
 * @returns ข้อความแสดงระยะเวลา เช่น "450ms" หรือ "1.5s"
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  const seconds = ms / 1000;
  return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)}s`;
}
