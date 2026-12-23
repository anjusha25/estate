import { Provider } from 'react-redux';
import { NavigationProvider } from '@/context/NavigationContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { AppRouter } from '@/routes';
import { registerApiAuthProviders } from '@/services';
import { store } from '@/store';

registerApiAuthProviders({
  getAccessToken: () => store.getState().auth.tokens.accessToken,
  getRefreshToken: () => store.getState().auth.tokens.refreshToken,
});

export function App() {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <NavigationProvider>
          <AppRouter />
        </NavigationProvider>
      </ThemeProvider>
    </Provider>
  );
}

export default App;
