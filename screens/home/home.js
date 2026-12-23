import { Alert, StyleSheet, Image, View, Dimensions } from 'react-native';

import Button from '../../components/Button/Button';
import * as ImagePicker from 'expo-image-picker';
import Colors from '../../constants/Colors';
import AdBanner from '../../components/ad-banner/ad-banner';

const { width } = Dimensions.get('window');

export default function Home({ navigation }) {
	const pickImage = async () => {
		try {
			const result = await ImagePicker.launchImageLibraryAsync({
				mediaTypes: ['images'],
				quality: 1,
				base64: true,
			});
			if (result.canceled) return;
			const image = result.assets[0]?.base64;
			if (!image) throw new Error('Missing image data');
			navigation.navigate('Generator', { mode: 'upload', image });
		} catch {
			Alert.alert('אוי', 'לא הצלחנו לפתוח את התמונה. נסו תמונה אחרת.');
		}
	};
	return (
		<View style={styles.screen}>
			<View style={styles.container}>
				<Image
					style={{ width: 100, height: 100 }}
					source={require('../../assets/images/app-icon-transparent.png')}
				/>
				<View style={{ alignItems: 'center', width: width * 0.8 }}>
					<Button block variant={'brand'} onPress={pickImage}>
						העלאת תמונה
					</Button>
					<Button block variant={'brand'} onPress={() => navigation.navigate('Generator', { mode: 'clean' })}>
						לוח חלק
					</Button>

					<Button
						style={{ marginTop: 50, width: 150 }}
						size={'xs'}
						variant={'secondary'}
						onPress={() => navigation.navigate('BugsPage')}
					>
						בקשות ודיווחים על באגים
					</Button>
				</View>
			</View>
			<AdBanner />
		</View>
	);
}

const styles = StyleSheet.create({
	screen: {
		flex: 1,
		backgroundColor: Colors.brand,
	},
	container: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
		backgroundColor: Colors.brand,
	},
	title: {
		fontSize: 20,
		fontWeight: 'bold',
	},
	separator: {
		marginVertical: 30,
		height: 1,
		width: '80%',
	},
});
