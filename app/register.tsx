import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { API_BASE } from '../config';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    setError('');
    if (!name || !email || !password) {
      setError('Por favor, completa todos los campos.');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await response.json();
      if (response.ok) {
        await AsyncStorage.setItem('auth_token', data.token);
        await AsyncStorage.setItem('auth_user', JSON.stringify(data.user));
        router.replace('/(tabs)');
      } else {
        if (data.errors) {
          const firstError = Object.values(data.errors)[0];
          setError(Array.isArray(firstError) ? firstError[0] as string : String(firstError));
        } else {
          setError(data.error || data.message || 'Error al registrar.');
        }
      }
    } catch (err: any) {
      setError(`Error de conexión: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* School Crest */}
        <View style={styles.logoArea}>
          <View style={styles.crestCircle}>
            <Text style={styles.crestIcon}>🏫</Text>
          </View>
          <Text style={styles.schoolName}>Escuela Técnica</Text>
          <Text style={styles.systemName}>SmartSchool</Text>
          <View style={styles.goldDivider} />
        </View>

        {/* Register Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Crear Cuenta</Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {error}</Text>
            </View>
          ) : null}

          <Text style={styles.inputLabel}>Nombre Completo</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="Ej: María García"
              placeholderTextColor="#999"
              value={name}
              onChangeText={setName}
              autoCorrect={false}
            />
          </View>

          <Text style={styles.inputLabel}>Correo Electrónico</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="correo@ejemplo.com"
              placeholderTextColor="#999"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <Text style={styles.inputLabel}>Contraseña</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="Mínimo 6 caracteres"
              placeholderTextColor="#999"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          {/* Register Button */}
          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]}
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Crear Cuenta</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Login Link */}
        <TouchableOpacity onPress={() => router.replace('/login')} style={styles.linkArea}>
          <Text style={styles.linkText}>
            ¿Ya tienes cuenta? <Text style={styles.linkBold}>Inicia Sesión</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#800000' },
  scrollContent: {
    flexGrow: 1, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 28, paddingVertical: 40,
  },
  logoArea: { alignItems: 'center', marginBottom: 30 },
  crestCircle: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 2, borderColor: '#D4AF37',
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  crestIcon: { fontSize: 40 },
  schoolName: { fontSize: 28, fontWeight: '900', color: '#FFFFFF', letterSpacing: 1.5 },
  systemName: { fontSize: 14, color: '#D4AF37', fontWeight: '600', letterSpacing: 2, textTransform: 'uppercase', marginTop: 2 },
  goldDivider: { width: 60, height: 3, backgroundColor: '#D4AF37', borderRadius: 2, marginTop: 12 },
  card: {
    width: '100%', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 28,
    elevation: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 12,
    borderTopWidth: 4, borderTopColor: '#D4AF37',
  },
  cardTitle: { fontSize: 22, fontWeight: '800', color: '#800000', textAlign: 'center', marginBottom: 22 },
  errorBox: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 10, padding: 12, marginBottom: 16 },
  errorText: { color: '#991B1B', fontSize: 13, textAlign: 'center', fontWeight: '600' },
  inputLabel: { fontSize: 13, fontWeight: '700', color: '#555', marginBottom: 6, marginLeft: 2 },
  inputWrap: { backgroundColor: '#F9F9F9', borderRadius: 10, borderWidth: 1, borderColor: '#E0E0E0', marginBottom: 16 },
  input: { color: '#333333', fontSize: 16, paddingVertical: 14, paddingHorizontal: 16 },
  primaryBtn: {
    backgroundColor: '#800000', paddingVertical: 16, borderRadius: 10, marginTop: 4,
    elevation: 3, shadowColor: '#800000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6,
  },
  primaryBtnDisabled: { opacity: 0.7 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', textAlign: 'center', letterSpacing: 0.5 },
  linkArea: { marginTop: 24 },
  linkText: { color: 'rgba(255,255,255,0.7)', fontSize: 14 },
  linkBold: { color: '#D4AF37', fontWeight: '800' },
});
