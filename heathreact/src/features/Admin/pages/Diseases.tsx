import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { AdminHeader } from '@/components/ui/AdminUI';
import DiseaseCatalogManager from '../components/DiseaseCatalogManager';
import { useUserStore } from '@/stores/user';
import { colors } from '@/theme/tokens';

export { filterDiseases, validateDiseaseForm } from '../components/DiseaseCatalogManager';

/** Trang Admin: quản lý danh mục bệnh lý (thêm / sửa / xoá mềm). Logic dùng chung nằm ở DiseaseCatalogManager. */
export default function AdminDiseasesPage() {
  const username = useUserStore((state) => state.username);
  const logout = useUserStore((state) => state.logout);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <AdminHeader icon="medkit-outline" identity={`Quản trị viên · ${username || 'admin'}`} onLogout={() => void logout()} />
      <DiseaseCatalogManager />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
});
