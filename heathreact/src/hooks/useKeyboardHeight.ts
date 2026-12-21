import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Chiều cao bàn phím đang mở (0 khi đóng).
 * Dùng cho các khối nổi (bottom sheet, modal chat đặt absolute) mà
 * KeyboardAvoidingView không đẩy được vì khối đó không nằm trong luồng layout.
 */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (event) => setHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return height;
}
