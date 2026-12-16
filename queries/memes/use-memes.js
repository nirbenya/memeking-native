import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import config from '../../config/config';

const useMemes = ({ category }) => {
	return useQuery({
		queryKey: ['memes', category],
		queryFn: () => {
			return axios.get(`${config.apiBaseUrl}/memes/category/${category}`).then(result => result.data);
		},
	});
};

export default useMemes;
