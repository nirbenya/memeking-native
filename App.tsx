import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import useCachedResources from './hooks/useCachedResources';
import useColorScheme from './hooks/useColorScheme';
import Navigation from './navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ActivityIndicator, View } from 'react-native';
import Text from './components/Text/Text';

import * as Updates from 'expo-updates';
import React from 'react';
import AppStateTracker from './services/app-state-tracker';
import Colors from './constants/Colors';
import { prepareAds } from './components/ad-banner/ad-banner';

const queryClient = new QueryClient();

export default function App() {
	const isLoadingComplete = useCachedResources();
	const colorScheme = useColorScheme();
	const [isUpdatingNewBundle, setIsUpdatingNewBundle] = React.useState(false);
	React.useEffect(() => {
		checkForUpdatedJavascriptBundle();
		void prepareAds();
	}, []);

	const checkForUpdatedJavascriptBundle = async () => {
		if (__DEV__ || !Updates.isEnabled) return;
		try {
			const update = await Updates.checkForUpdateAsync();
			if (update.isAvailable) {
				setIsUpdatingNewBundle(true);
				await Updates.fetchUpdateAsync();
				await Updates.reloadAsync();
			} else {
				console.log('no update available');
			}
		} catch (e) {
			console.log('error getting updates');
		} finally {
			setIsUpdatingNewBundle(false);
			void queryClient.invalidateQueries();
		}
	};

	if (!isLoadingComplete) {
		return null;
	}

	if (isUpdatingNewBundle) {
		return (
			<SafeAreaProvider>
				<View
					style={{
						flex: 1,
						padding: 100,
						backgroundColor: Colors.brand,
						alignItems: 'center',
						justifyContent: 'center',
					}}
				>
					<View>
						<Text bold={false} style={{ textAlign: 'center' }} variant={'white'} size={'xl'}>
							מעדכנים לגרסה החדשה ביותר
						</Text>
						<View style={{ marginTop: 16 }}>
							<ActivityIndicator color={'white'} size={'large'} />
						</View>
					</View>
				</View>
			</SafeAreaProvider>
		);
	}

	return (
		<SafeAreaProvider>
			<QueryClientProvider client={queryClient}>
				<Navigation colorScheme={colorScheme} />
				<AppStateTracker onComingFromBackgroundToForeground={checkForUpdatedJavascriptBundle} />
				<StatusBar style="light" />
			</QueryClientProvider>
		</SafeAreaProvider>
	);
}
