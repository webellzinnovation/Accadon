// Season categories, offered as two families with every option visible.
// Age family covers the under-N ladder plus the senior and veterans groups;
// level family is the skill band a season can rank by.
export type SeasonCategoryPreset = {
  key: string;
  family: 'age' | 'level';
  kind: 'age' | 'mens' | 'womens' | 'veterans' | 'boys' | 'girls' | 'level';
  level: 'beginner' | 'intermediate' | 'advanced' | 'professional' | null;
  label: string;
  gender: 'male' | 'female' | 'mixed' | null;
  min_age: number | null;
  max_age: number | null;
};

const under = (n: number, gender: 'male' | 'female' | null, label: string): SeasonCategoryPreset => ({
  key: `u${n}`,
  family: 'age',
  kind: 'age',
  level: null,
  label,
  gender,
  min_age: null,
  max_age: n - 1,
});

export const SEASON_AGE_CATEGORIES: SeasonCategoryPreset[] = [
  under(9, null, 'Under 9'),
  under(11, null, 'Under 11'),
  under(13, null, 'Under 13'),
  under(15, null, 'Under 15'),
  under(17, null, 'Under 17'),
  under(19, null, 'Under 19'),
  {key: 'mens', family: 'age', kind: 'mens', level: null, label: "Men's", gender: 'male', min_age: null, max_age: null},
  {key: 'womens', family: 'age', kind: 'womens', level: null, label: "Women's", gender: 'female', min_age: null, max_age: null},
  {key: 'veterans', family: 'age', kind: 'veterans', level: null, label: 'Veterans', gender: null, min_age: 40, max_age: null},
  {key: 'boys', family: 'age', kind: 'boys', level: null, label: 'Boys', gender: 'male', min_age: null, max_age: null},
  {key: 'girls', family: 'age', kind: 'girls', level: null, label: 'Girls', gender: 'female', min_age: null, max_age: null},
];

export const SEASON_LEVEL_CATEGORIES: SeasonCategoryPreset[] = [
  {key: 'beginner', family: 'level', kind: 'level', level: 'beginner', label: 'Beginner', gender: null, min_age: null, max_age: null},
  {key: 'intermediate', family: 'level', kind: 'level', level: 'intermediate', label: 'Intermediate', gender: null, min_age: null, max_age: null},
  {key: 'advanced', family: 'level', kind: 'level', level: 'advanced', label: 'Advanced', gender: null, min_age: null, max_age: null},
  {key: 'professional', family: 'level', kind: 'level', level: 'professional', label: 'Professional', gender: null, min_age: null, max_age: null},
];

export const SEASON_CATEGORY_PRESETS = [...SEASON_AGE_CATEGORIES, ...SEASON_LEVEL_CATEGORIES];

export const DEFAULT_SEASON_POINTS = [
  {position: 'winner', label: 'Winner', points: 100},
  {position: 'runner_up', label: 'Runner-up', points: 60},
  {position: 'semi_finalist', label: 'Semi-finalist', points: 40},
  {position: 'quarter_finalist', label: 'Quarter-finalist', points: 20},
  {position: 'participation', label: 'Played', points: 10},
];
