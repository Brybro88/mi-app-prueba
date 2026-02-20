import React, { useEffect, useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TextInput,
  Alert,
  TouchableOpacity,
  Modal,
  ScrollView,
  Image,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { API_BASE } from '../../config';

// ─── Theme Colors ─────────────────────────────────────────────
const GUINDA = '#800000';
const GOLD = '#D4AF37';
const CREAM = '#FAF8F1';
const TEXT_DARK = '#333333';
const CARD_BG = '#FFFFFF';

// ─── Helper: get auth headers ─────────────────────────────────
async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await AsyncStorage.getItem('auth_token');
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ─── Interfaces ───────────────────────────────────────────────
interface Alumno {
  id: number;
  name: string;
  grade: string;
  photo_url: string | null;
  parent_name?: string | null;
}

interface Attendance {
  id: number;
  student_id: number;
  check_in: string;
  status: string;
}

interface DashboardStats {
  total_students: number;
  attendance_today: number;
  absent_today: number;
  attendance_rate: number;
}

// ─── DashboardHeader Component ────────────────────────────────
function DashboardHeader({ stats, loading }: { stats: DashboardStats | null; loading: boolean }) {
  if (loading && !stats) {
    return (
      <View style={dashStyles.container}>
        <ActivityIndicator size="large" color={GUINDA} />
      </View>
    );
  }

  if (!stats) return null;

  const rate = stats.attendance_rate;

  return (
    <View style={dashStyles.container}>
      {/* Header Banner */}
      <View style={dashStyles.banner}>
        <Text style={dashStyles.bannerTitle}>📊 Reporte Diario</Text>
        <Text style={dashStyles.bannerDate}>
          {new Date().toLocaleDateString('es-MX', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </Text>
      </View>

      {/* Stats Cards */}
      <View style={dashStyles.cardsRow}>
        <View style={[dashStyles.card, { backgroundColor: GUINDA }]}>
          <Text style={dashStyles.cardIcon}>👨‍🎓</Text>
          <Text style={[dashStyles.cardValue, { color: '#FFF' }]}>{stats.total_students}</Text>
          <Text style={[dashStyles.cardLabel, { color: 'rgba(255,255,255,0.8)' }]}>Total</Text>
        </View>
        <View style={[dashStyles.card, { backgroundColor: '#14532D' }]}>
          <Text style={dashStyles.cardIcon}>✅</Text>
          <Text style={[dashStyles.cardValue, { color: '#FFF' }]}>{stats.attendance_today}</Text>
          <Text style={[dashStyles.cardLabel, { color: 'rgba(255,255,255,0.8)' }]}>Presentes</Text>
        </View>
        <View style={[dashStyles.card, { backgroundColor: '#7F1D1D' }]}>
          <Text style={dashStyles.cardIcon}>❌</Text>
          <Text style={[dashStyles.cardValue, { color: '#FFF' }]}>{stats.absent_today}</Text>
          <Text style={[dashStyles.cardLabel, { color: 'rgba(255,255,255,0.8)' }]}>Ausentes</Text>
        </View>
      </View>

      {/* Attendance Rate */}
      <View style={dashStyles.rateContainer}>
        <View style={dashStyles.rateHeader}>
          <Text style={dashStyles.rateLabel}>Tasa de Asistencia</Text>
          <Text style={[dashStyles.rateValue, { color: rate >= 70 ? '#166534' : rate >= 40 ? '#92400E' : '#991B1B' }]}>
            {rate}%
          </Text>
        </View>
        <View style={dashStyles.progressTrack}>
          <View
            style={[
              dashStyles.progressFill,
              {
                width: `${Math.min(rate, 100)}%`,
                backgroundColor: rate >= 70 ? '#166534' : rate >= 40 ? GOLD : '#991B1B',
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

// ─── Main App ─────────────────────────────────────────────────
export default function App() {
  const [alumnos, setAlumnos] = useState<Alumno[]>([]);
  const [nombre, setNombre] = useState('');
  const [grado, setGrado] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [recargar, setRecargar] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Load role on mount
  useEffect(() => {
    AsyncStorage.getItem('auth_user').then((raw) => {
      if (raw) {
        try {
          const user = JSON.parse(raw);
          setIsAdmin(user.role === 'admin');
        } catch {}
      }
    });
  }, []);

  // Dashboard stats
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // Modal states
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedStudentName, setSelectedStudentName] = useState('');
  const [selectedStudentHistory, setSelectedStudentHistory] = useState<Attendance[]>([]);

  // ── Fetch dashboard stats ──
  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE}/dashboard-stats`, { headers });
      const json = await res.json();
      setDashboardStats(json);
    } catch (err) {
      console.error('Stats error:', err);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  // ── Fetch students ──
  const fetchAlumnos = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE}/alumnos`, { headers });
      const json = await res.json();
      setAlumnos(json);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    fetchAlumnos();
    fetchStats();
  }, [recargar, fetchAlumnos, fetchStats]);

  // Pull-to-refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const headers = await getAuthHeaders();
      const [studentsRes, statsRes] = await Promise.all([
        fetch(`${API_BASE}/alumnos`, { headers }),
        fetch(`${API_BASE}/dashboard-stats`, { headers }),
      ]);
      setAlumnos(await studentsRes.json());
      setDashboardStats(await statsRes.json());
    } catch (err) {
      console.error(err);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // ── Save student ──
  const guardarAlumno = async () => {
    if (!nombre || !grado) {
      Alert.alert('Error', 'Escribe nombre y grado');
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE}/alumnos`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: nombre, grade: grado }),
      });
      if (response.ok) {
        Alert.alert('✅ Éxito', 'Alumno inscrito correctamente');
        setNombre('');
        setGrado('');
        setRecargar(!recargar);
      } else {
        const errorText = await response.text();
        Alert.alert('Error', `Error ${response.status}: ${errorText}`);
      }
    } catch (error: any) {
      Alert.alert('Error de Conexión', `No se pudo conectar:\n\n${error.message}`);
    }
  };

  // ── Check-In ──
  const handleCheckIn = async (studentId: number) => {
    try {
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE}/attendances`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ student_id: studentId }),
      });
      const data = await response.json();
      if (response.status === 201) {
        Alert.alert('✅ Éxito', data.mensaje);
        fetchStats();
      } else if (response.status === 409) {
        Alert.alert('⚠️ Aviso', data.error);
      } else {
        Alert.alert('Error', JSON.stringify(data));
      }
    } catch (error: any) {
      Alert.alert('Error de Conexión', `No se pudo conectar:\n\n${error.message}`);
    }
  };

  // ── View history ──
  const handleViewHistory = async (studentId: number, studentName: string) => {
    try {
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE}/students/${studentId}/attendances`, { headers });
      const data = await response.json();
      setSelectedStudentName(studentName);
      setSelectedStudentHistory(data.attendances);
      setModalVisible(true);
    } catch (error: any) {
      Alert.alert('Error de Conexión', `No se pudo cargar el historial:\n\n${error.message}`);
    }
  };

  // ── Photo upload ──
  const handleAddPhoto = async (studentId: number) => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso Denegado', 'Se necesita acceso a la cámara para tomar la foto.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled) return;

    const photo = result.assets[0];
    const formData = new FormData();
    formData.append('photo', {
      uri: photo.uri,
      type: 'image/jpeg',
      name: `student_${studentId}.jpg`,
    } as any);

    try {
      const token = await AsyncStorage.getItem('auth_token');
      const response = await fetch(`${API_BASE}/students/${studentId}/photo`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });
      const data = await response.json();
      if (response.status === 201) {
        Alert.alert('✅ Éxito', data.mensaje);
        setRecargar(!recargar);
      } else {
        Alert.alert('Error', JSON.stringify(data));
      }
    } catch (error: any) {
      Alert.alert('Error de Conexión', `No se pudo subir la foto:\n\n${error.message}`);
    }
  };

  // ── Format date ──
  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    const day = date.toLocaleDateString('es-MX', { year: 'numeric', month: '2-digit', day: '2-digit' });
    const time = date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    return { day, time };
  };

  // ── Logout ──
  const handleLogout = async () => {
    try {
      const headers = await getAuthHeaders();
      fetch(`${API_BASE}/logout`, { method: 'POST', headers }).catch(() => {});
    } catch {}
    await AsyncStorage.multiRemove(['auth_token', 'auth_user']);
    router.replace('/login');
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={alumnos}
        keyExtractor={(item) => item.id.toString()}
        ListHeaderComponent={
          <View>
            {/* Top Bar */}
            <View style={styles.topBar}>
              <Text style={styles.topBarTitle}>📋 Panel de Control</Text>
              <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                <Text style={styles.logoutText}>Cerrar Sesión</Text>
              </TouchableOpacity>
            </View>

            <DashboardHeader stats={dashboardStats} loading={statsLoading} />

            {/* Enrollment Form */}
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Inscribir Alumno</Text>
              <View style={styles.formDivider} />
              <TextInput
                style={styles.formInput}
                placeholder="Nombre del Alumno"
                placeholderTextColor="#999"
                value={nombre}
                onChangeText={setNombre}
              />
              <TextInput
                style={styles.formInput}
                placeholder="Grado (Ej: 5to A)"
                placeholderTextColor="#999"
                value={grado}
                onChangeText={setGrado}
              />
              <TouchableOpacity style={styles.enrollBtn} onPress={guardarAlumno} activeOpacity={0.8}>
                <Text style={styles.enrollBtnText}>＋ Inscribir</Text>
              </TouchableOpacity>
            </View>

            {/* List Title */}
            <View style={styles.sectionHeader}>
              <View style={styles.sectionDot} />
              <Text style={styles.sectionTitle}>Lista de Alumnos</Text>
              <View style={styles.sectionLine} />
            </View>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[GUINDA]} tintColor={GUINDA} />
        }
        renderItem={({ item }) => (
          <View style={styles.studentCard}>
            <View style={styles.goldStripe} />
            <View style={styles.cardContent}>
              {/* Avatar */}
              {item.photo_url ? (
                <Image source={{ uri: item.photo_url }} style={styles.avatar} />
              ) : (
                <TouchableOpacity
                  style={styles.avatarPlaceholder}
                  onPress={() => handleAddPhoto(item.id)}
                >
                  <Text style={styles.avatarText}>📷</Text>
                </TouchableOpacity>
              )}

              {/* Info */}
              <View style={styles.cardInfo}>
                <Text style={styles.studentName}>{item.name}</Text>
                <Text style={styles.studentGrade}>{item.grade}</Text>
                {isAdmin && item.parent_name && (
                  <Text style={styles.parentLabel}>👤 Padre: {item.parent_name}</Text>
                )}

                {/* Action Buttons */}
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.pillBtn}
                    onPress={() => handleViewHistory(item.id, item.name)}
                  >
                    <Text style={styles.pillBtnText}>📄 Historial</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.pillBtn, styles.pillBtnCheckIn]}
                    onPress={() => handleCheckIn(item.id)}
                  >
                    <Text style={[styles.pillBtnText, styles.pillBtnCheckInText]}>✅ Check-In</Text>
                  </TouchableOpacity>
                  {item.photo_url && (
                    <TouchableOpacity
                      style={[styles.pillBtn, styles.pillBtnPhoto]}
                      onPress={() => handleAddPhoto(item.id)}
                    >
                      <Text style={styles.pillBtnText}>📷</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📚</Text>
            <Text style={styles.emptyText}>No hay alumnos inscritos aún.</Text>
            <Text style={styles.emptySubtext}>Usa el formulario arriba para inscribir al primer alumno.</Text>
          </View>
        }
      />

      {/* MODAL - Attendance History */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>📋 Historial de Asistencias</Text>
              <Text style={styles.modalStudentName}>{selectedStudentName}</Text>
              <View style={styles.modalGoldDivider} />
            </View>

            {selectedStudentHistory.length === 0 ? (
              <Text style={styles.modalEmpty}>No hay registros de asistencia.</Text>
            ) : (
              <ScrollView style={styles.historyList}>
                {selectedStudentHistory.map((record) => {
                  const { day, time } = formatDateTime(record.check_in);
                  return (
                    <View key={record.id} style={styles.historyItem}>
                      <Text style={styles.historyDate}>📅 {day}</Text>
                      <Text style={styles.historyTime}>🕐 {time}</Text>
                    </View>
                  );
                })}
              </ScrollView>
            )}

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.modalCloseBtnText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Dashboard Styles ─────────────────────────────────────────
const dashStyles = StyleSheet.create({
  container: {
    marginBottom: 16,
    backgroundColor: CARD_BG,
    borderRadius: 14,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    overflow: 'hidden',
  },
  banner: {
    backgroundColor: GUINDA,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  bannerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  bannerDate: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
    textTransform: 'capitalize',
  },
  cardsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    padding: 14,
  },
  card: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  cardIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 28,
    fontWeight: '900',
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  rateContainer: {
    marginHorizontal: 14,
    marginBottom: 14,
    backgroundColor: '#FAFAF7',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EEE',
  },
  rateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  rateLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_DARK,
  },
  rateValue: {
    fontSize: 18,
    fontWeight: '900',
  },
  progressTrack: {
    height: 8,
    backgroundColor: '#E5E5E0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
});

// ─── Main Styles ──────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: CREAM,
    paddingHorizontal: 16,
  },
  // Top Bar
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 4,
  },
  topBarTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: GUINDA,
  },
  logoutBtn: {
    backgroundColor: CARD_BG,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: GUINDA,
  },
  logoutText: {
    color: GUINDA,
    fontWeight: '700',
    fontSize: 12,
  },
  // Form
  formCard: {
    backgroundColor: CARD_BG,
    borderRadius: 14,
    padding: 20,
    marginBottom: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    borderTopWidth: 3,
    borderTopColor: GOLD,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: GUINDA,
    textAlign: 'center',
  },
  formDivider: {
    width: 40,
    height: 2,
    backgroundColor: GOLD,
    alignSelf: 'center',
    marginVertical: 12,
    borderRadius: 1,
  },
  formInput: {
    backgroundColor: '#FAFAF7',
    padding: 14,
    marginBottom: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E5E0',
    fontSize: 15,
    color: TEXT_DARK,
  },
  enrollBtn: {
    backgroundColor: GUINDA,
    paddingVertical: 14,
    borderRadius: 10,
    marginTop: 4,
  },
  enrollBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
    textAlign: 'center',
  },
  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 4,
  },
  sectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: GUINDA,
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: GUINDA,
    marginRight: 10,
  },
  sectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#D5D0C8',
  },
  // Student Card
  studentCard: {
    flexDirection: 'row',
    backgroundColor: CARD_BG,
    borderRadius: 12,
    marginBottom: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    overflow: 'hidden',
  },
  goldStripe: {
    width: 4,
    backgroundColor: GOLD,
  },
  cardContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: GOLD,
  },
  avatarPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: CREAM,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#D5D0C8',
    borderStyle: 'dashed',
  },
  avatarText: {
    fontSize: 20,
  },
  cardInfo: {
    flex: 1,
    marginLeft: 12,
  },
  studentName: {
    fontWeight: '800',
    fontSize: 15,
    color: TEXT_DARK,
  },
  studentGrade: {
    color: '#777',
    fontSize: 13,
    marginBottom: 2,
  },
  parentLabel: {
    fontSize: 11,
    color: GUINDA,
    fontWeight: '700',
    marginBottom: 4,
  },
  // Pill Buttons
  actionRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  pillBtn: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D5D0C8',
    backgroundColor: CREAM,
  },
  pillBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: TEXT_DARK,
  },
  pillBtnCheckIn: {
    borderColor: GUINDA,
    backgroundColor: GUINDA,
  },
  pillBtnCheckInText: {
    color: '#FFFFFF',
  },
  pillBtnPhoto: {
    borderColor: GOLD,
  },
  // Empty State
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#888',
  },
  emptySubtext: {
    fontSize: 13,
    color: '#AAA',
    marginTop: 4,
    textAlign: 'center',
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: CARD_BG,
    borderRadius: 16,
    padding: 24,
    width: '88%',
    maxHeight: '70%',
    borderTopWidth: 4,
    borderTopColor: GOLD,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: GUINDA,
  },
  modalStudentName: {
    fontSize: 15,
    color: '#666',
    marginTop: 4,
  },
  modalGoldDivider: {
    width: 40,
    height: 2,
    backgroundColor: GOLD,
    marginTop: 10,
    borderRadius: 1,
  },
  modalEmpty: {
    textAlign: 'center',
    color: '#999',
    marginVertical: 20,
    fontSize: 14,
  },
  historyList: {
    maxHeight: 280,
  },
  historyItem: {
    backgroundColor: CREAM,
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: GOLD,
  },
  historyDate: {
    fontSize: 14,
    fontWeight: '700',
    color: TEXT_DARK,
  },
  historyTime: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  modalCloseBtn: {
    backgroundColor: GUINDA,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 16,
  },
  modalCloseBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    textAlign: 'center',
    fontSize: 15,
  },
});