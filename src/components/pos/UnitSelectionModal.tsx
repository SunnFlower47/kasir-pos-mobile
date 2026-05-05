import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Product, ProductUnit } from '../../types';
import { theme } from '../../constants/theme';
import { formatCurrency } from '../../utils/formatters';

interface UnitSelectionModalProps {
    visible: boolean;
    product: Product | null;
    onSelect: (unit: ProductUnit | null) => void; // null means base unit
    onClose: () => void;
}

const UnitSelectionModal: React.FC<UnitSelectionModalProps> = ({
    visible,
    product,
    onSelect,
    onClose,
}) => {
    if (!product) return null;

    const baseUnit = product.unit;
    const productUnits = product.product_units || [];

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <View style={styles.content}>
                    <View style={styles.header}>
                        <Text style={styles.title}>Pilih Satuan</Text>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <MaterialCommunityIcons name="close" size={24} color={theme.colors.gray[500]} />
                        </TouchableOpacity>
                    </View>

                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={styles.subtitle}>Pilih satuan untuk ditambahkan ke keranjang:</Text>

                    <ScrollView style={styles.list}>
                        {/* Base Unit Option */}
                        <TouchableOpacity
                            style={styles.option}
                            onPress={() => onSelect(null)}
                        >
                            <View style={styles.optionInfo}>
                                <Text style={styles.unitName}>{baseUnit?.name || 'Satuan Dasar'} ({baseUnit?.symbol})</Text>
                                <Text style={styles.conversion}>1 x {baseUnit?.symbol}</Text>
                            </View>
                            <Text style={styles.price}>{formatCurrency(product.selling_price)}</Text>
                        </TouchableOpacity>

                        {/* Alternative Units */}
                        {productUnits.map((pu) => {
                            // Use specific unit price if available, otherwise calculate
                            const calculatedPrice = (pu.selling_price && Number(pu.selling_price) > 0)
                                ? Number(pu.selling_price)
                                : (product.selling_price * pu.conversion_factor);

                            return (
                                <TouchableOpacity
                                    key={pu.id}
                                    style={styles.option}
                                    onPress={() => onSelect(pu)}
                                >
                                    <View style={styles.optionInfo}>
                                        <Text style={styles.unitName}>{pu.unit.name} ({pu.unit.symbol})</Text>
                                        <Text style={styles.conversion}>
                                            {pu.conversion_factor} x {baseUnit?.symbol}
                                        </Text>
                                    </View>
                                    <Text style={styles.price}>{formatCurrency(calculatedPrice)}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: theme.spacing.md,
    },
    content: {
        backgroundColor: '#fff',
        borderRadius: theme.borderRadius.lg,
        width: '100%',
        maxWidth: 400,
        maxHeight: '80%',
        padding: theme.spacing.md,
        ...theme.shadows.lg,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: theme.spacing.base,
    },
    title: {
        fontSize: theme.fontSizes.lg,
        fontWeight: theme.fontWeights.bold,
        color: theme.commonColors.textPrimary,
    },
    closeButton: {
        padding: 4,
    },
    productName: {
        fontSize: theme.fontSizes.base,
        fontWeight: theme.fontWeights.semibold,
        color: theme.commonColors.primary,
        marginBottom: theme.spacing.xs,
    },
    subtitle: {
        fontSize: theme.fontSizes.sm,
        color: theme.commonColors.textSecondary,
        marginBottom: theme.spacing.md,
    },
    list: {
        maxHeight: 300,
    },
    option: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: theme.spacing.md,
        backgroundColor: theme.colors.gray[50],
        borderRadius: theme.borderRadius.base,
        marginBottom: theme.spacing.sm,
        borderWidth: 1,
        borderColor: theme.commonColors.borderLight,
    },
    optionInfo: {
        flex: 1,
    },
    unitName: {
        fontSize: theme.fontSizes.base,
        fontWeight: theme.fontWeights.medium,
        color: theme.commonColors.textPrimary,
    },
    conversion: {
        fontSize: theme.fontSizes.xs,
        color: theme.commonColors.textSecondary,
        marginTop: 2,
    },
    price: {
        fontSize: theme.fontSizes.base,
        fontWeight: theme.fontWeights.bold,
        color: theme.commonColors.success,
    },
});

export default UnitSelectionModal;
