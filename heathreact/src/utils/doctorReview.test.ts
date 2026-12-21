import { severityKey, severityLabel, severityTone } from './doctorReview';

describe('severityLabel', () => {
  it('dịch các mức chuẩn sang tiếng Việt', () => {
    expect(severityLabel('LOW')).toBe('Thấp');
    expect(severityLabel('MODERATE')).toBe('Trung bình');
    expect(severityLabel('HIGH')).toBe('Cao');
    expect(severityLabel('CRITICAL')).toBe('Khẩn cấp');
  });

  it('quy các giá trị cũ hoặc chữ thường về cùng một bộ nhãn', () => {
    expect(severityLabel('MEDIUM')).toBe('Trung bình');
    expect(severityLabel('medium')).toBe('Trung bình');
    expect(severityLabel('SEVERE')).toBe('Cao');
    expect(severityLabel(' high ')).toBe('Cao');
  });

  it('giá trị lạ giữ nguyên chữ gốc, rỗng thì báo chưa rõ', () => {
    expect(severityLabel('UNKNOWN_LEVEL')).toBe('UNKNOWN_LEVEL');
    expect(severityLabel(null)).toBe('Chưa rõ');
    expect(severityLabel('  ')).toBe('Chưa rõ');
  });

  it('mức thấp dùng tông trung tính để chữ vẫn đọc được, mức cao dùng tông cảnh báo', () => {
    expect(severityTone('LOW')).toBe('muted');
    expect(severityTone('MEDIUM')).toBe('warning');
    expect(severityTone('HIGH')).toBe('error');
    expect(severityTone('CRITICAL')).toBe('error');
    expect(severityTone('unknown')).toBe('muted');
  });

  it('severityKey chỉ trả về khoá hợp lệ hoặc null', () => {
    expect(severityKey('medium')).toBe('MODERATE');
    expect(severityKey('')).toBeNull();
    expect(severityKey('không rõ')).toBeNull();
  });
});
