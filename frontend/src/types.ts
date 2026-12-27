export type TabId = 'home' | 'map' | 'browse' | 'parties' | 'caste' | 'trees' | 'research';
export type MapLayerId = 'party' | 'swing' | 'cabinet' | 'kingmakers' | 'strongholds' | 'context';

export interface SourceItem {
  source_id: string;
  source_name: string;
  source_url: string;
  category: string;
  citation?: string;
  licence_note?: string;
  retrieved_on: string;
  verification_status: string;
}

export interface ElectionMeta {
  year: number;
  assembly_no: number;
  era: string;
  house_size: number;
  statewide_turnout_pct: number | null;
  total_electors: number | null;
  ruling_alliance: string;
  pre_poll_note: string;
  cm_post_election: string;
  cm_home_region: string;
  coalition_seats: number | null;
  source_name: string;
  source_url: string;
  retrieved_on: string;
  verification_status: string;
}

export interface EraMeta {
  era_id: string;
  label: string;
  house_size: number;
  elections: string;
  has_ac_polygons: number;
  notes: string;
}

export interface DistrictMeta {
  raw_key: string;
  district: string;
  old_name: string | null;
  marathi: string | null;
  region: string;
  tier_hint: string;
}

export interface MetaBundle {
  as_of_date: string;
  retrieved_on: string;
  elections: ElectionMeta[];
  eras: EraMeta[];
  districts: DistrictMeta[];
  sources: SourceItem[];
}

export interface PartyInfo {
  party_code: string;
  party_name: string;
  marathi_name: string | null;
  short_label: string;
  color_hex: string;
  symbol_glyph: string;
  founded_year: number | null;
  parent_party: string | null;
  notes: string | null;
}

export interface PartySeriesRow {
  year: number;
  party: string;
  votes: number;
  vote_share_pct: number;
  contested: number;
  won: number;
  seat_share_pct: number;
  strike_rate_pct: number;
  alliance: string;
}

export interface PartyLineageEdge {
  from_party: string;
  to_party: string;
  event_year: number;
  event_type: string;
  summary: string;
  source_id: string;
}

export interface PedersenRow {
  from_year: number;
  to_year: number;
  pedersen_raw_pct: number;
  pedersen_lineage_pct: number;
  boundary_break: boolean;
}

export interface YearSummaryRow {
  year: number;
  seats: number;
  close_under_5: number;
  close_under_3: number;
  spoiler_seats: number;
  avg_seat_enp: number;
  avg_margin_pct: number;
  avg_turnout_pct: number;
  total_candidates: number;
  women_contested: number | null;
  women_won: number | null;
}

export interface PartiesBundle {
  parties: PartyInfo[];
  lineage_edges: PartyLineageEdge[];
  series: PartySeriesRow[];
  statewide_enp: Record<string, { enp_votes: number | null; enp_seats: number | null; total_valid_votes: number }>;
  regional_seats_2009_plus: { year: number; region: string; party: string; seats: number }[];
  pedersen_volatility: PedersenRow[];
  yearly_summary?: YearSummaryRow[];
}

export interface SeatResult {
  result_id?: number;
  election_year: number;
  election_month?: number | null;
  election_type: string;
  ac_key: string;
  contest_status?: string | null;
  contest_status_source_url?: string | null;
  ac_no: number;
  ac_name: string;
  district: string | null;
  region: string | null;
  delimitation_era: string;
  reservation_status: string | null;
  urban_rural_tier: string | null;
  centroid_lat: number | null;
  centroid_lon: number | null;
  male_electors_2024?: number | null;
  female_electors_2024?: number | null;
  third_gender_electors_2024?: number | null;
  winner_name: string;
  person_id?: string | null;
  winner_party: string;
  winner_raw_party?: string | null;
  winner_alliance: string | null;
  winner_votes: number | null;
  winner_vote_pct: number | null;
  runnerup_name: string | null;
  runnerup_party: string | null;
  runnerup_votes: number | null;
  third_votes?: number | null;
  margin_votes: number | null;
  margin_pct: number | null;
  total_valid_votes: number | null;
  electors: number | null;
  n_candidates: number | null;
  turnout_pct: number | null;
  female_turnout_pct: number | null;
  enp: number | null;
  spoiler_gap_flag: number | null;
  from_year?: number | null;
  winning_party_change_pp?: number | null;
  nda_vote_pct_change_pp?: number | null;
  upa_vote_pct_change_pp?: number | null;
  incumbent_party_retained?: number | null;
  close_margin_under_3pct?: number | null;
  lisa_cluster?: string | null;
  lisa_p_fdr?: number | null;
  source_name: string;
  source_url: string;
  verification_status: string;
}

export interface YearBundle {
  year: number;
  has_polygons: boolean;
  polygon_era?: '2009+' | '1978-2004' | null;
  has_swing: boolean;
  seats: SeatResult[];
}

export interface CabinetRow {
  cab_row_id: number;
  govt_id: string;
  election_year: number;
  term_start: string;
  term_end: string | null;
  person_id: string | null;
  minister_name: string;
  party: string;
  minister_rank: string;
  portfolios_held: string;
  portfolio_weight: number;
  sum_portfolio_weight: number | null;
  home_ac_key: string | null;
  home_ac_name: string | null;
  home_district: string | null;
  home_region: string | null;
  is_mlc: number;
  caste_group: string | null;
  sub_caste: string | null;
  change_note: string | null;
  source_name: string;
  source_url: string;
  verification_status: string;
}

export interface CmTerm {
  cm_term_id: string;
  govt_id: string;
  election_year: number;
  cm_name: string;
  person_id: string | null;
  party: string;
  term_start: string;
  term_end: string | null;
  tenure_days: number | null;
  term_type: string;
  home_ac_key: string | null;
  home_district: string | null;
  home_region: string | null;
  caste_group: string | null;
  coalition_seats: number | null;
  pre_poll_alliance: string | null;
  governing_coalition: string | null;
  source_name: string;
  source_url: string;
}

export interface CabinetsBundle {
  as_of_date: string;
  cm_terms: CmTerm[];
  cabinet_2024_2026: CabinetRow[];
  disparity: {
    as_of_date: string;
    active_tracked_ministers: number;
    note: string;
    total_max_points: number;
    total_sum_points: number;
    by_region: {
      region: string;
      ministers: number;
      max_weight_points: number;
      sum_weight_points: number;
      share_max_pct: number;
      share_sum_pct: number;
      ruling_mla_seats: number;
      ruling_mla_share_pct: number;
      disparity_index_max: number | null;
      disparity_index_sum: number | null;
    }[];
    by_caste_group: {
      caste_group: string;
      ministers: number;
      minister_share_pct: number;
      max_weight_points: number;
      sum_weight_points: number;
      share_max_pct: number;
      share_sum_pct: number;
    }[];
    by_party: {
      party: string;
      ministers: number;
      max_weight_points: number;
      sum_weight_points: number;
      share_max_pct: number;
      share_sum_pct: number;
    }[];
  };
  verified_2025_2026_events: { date: string; title: string; detail: string }[];
}

export interface CasteRow {
  demo_id: number;
  election_year: number;
  social_bloc: string;
  sub_group: string;
  est_population_pct: number | null;
  population_count: number | null;
  sample_size: number | null;
  csds_inc_vote_pct: number | null;
  csds_ncp_vote_pct: number | null;
  csds_bjp_vote_pct: number | null;
  csds_shs_vote_pct: number | null;
  csds_thirdfront_vote_pct: number | null;
  data_type_flag: string;
  note: string | null;
  source_name: string;
  source_url: string;
}

export interface CasteBundle {
  demographics: CasteRow[];
  economy_drivers: {
    driver_id: number;
    election_year: number;
    region: string;
    key_catalyst_note: string;
    source_name: string;
    source_url: string;
  }[];
  disparity: CabinetsBundle['disparity'];
}

export interface TreeNode {
  id: string;
  name: string;
  caste_group: string | null;
  sub_caste: string | null;
  gender: string | null;
  birth_year: number | null;
  education: string | null;
  tree_id: string | null;
  kinship_tag: string | null;
  trajectory: string | null;
  origin: string | null;
  degree: number;
  out_degree: number;
  betweenness: number;
  source_name: string;
  source_url: string;
  verification_status: string;
  portfolios: {
    minister_rank: string;
    portfolios_held: string;
    portfolio_weight: number;
    term_start: string;
    term_end: string | null;
  }[];
}

export interface TreeEdge {
  source: string;
  target: string;
  edge_type: 'mentorship' | 'family' | 'party_migration';
  label: string;
  year: number | null;
  source_name: string;
  source_url: string;
  verification_status: string;
}

export interface TreesBundle {
  nodes: TreeNode[];
  edges: TreeEdge[];
  stats: {
    total_nodes: number;
    total_edges: number;
    edge_type_counts: Record<string, number>;
  };
}

export interface AnalyticsBundle {
  spatial: {
    morans_i: {
      from_year: number;
      to_year: number;
      variable: string;
      global_morans_i: number;
      expected_i: number;
      z_score: number;
      p_perm: number;
      significant_fdr_05: number;
      n_polygons: number;
      n_islands: number;
      island_rule: string;
      permutations: number;
      multiple_testing: string;
    }[];
    swing_note: string;
  };
  reelection_model: {
    status: string;
    model: string;
    panel: string;
    n_total: number;
    n_train: number;
    n_test: number;
    base_reelection_rate_pct: number;
    test_roc_auc: number;
    test_brier_score: number;
    omitted_features_note: string;
    interpretation_disclaimer: string;
    coefficients: {
      feature: string;
      label: string;
      std_coef: number;
      odds_ratio_1sd: number;
      ci95_low: number;
      ci95_high: number;
    }[];
    multi_cycle?: {
      cycles: {
        from_year: number;
        to_year: number;
        n_incumbents: number;
        reelected: number;
        reelection_rate_pct: number;
        turncoat_count: number;
        turncoat_rate_pct: number;
        turncoat_reelection_pct: number;
        loyal_reelection_pct: number;
      }[];
      excluded_pair_note: string;
      pooled_temporal: {
        train_cycles: string;
        test_cycle: string;
        n_total: number;
        n_train: number;
        n_test: number;
        base_reelection_rate_pct: number;
        test_roc_auc: number;
        test_brier_score: number;
        coefficients: {
          feature: string;
          label: string;
          std_coef: number;
          odds_ratio_1sd: number;
          ci95_low: number;
          ci95_high: number;
        }[];
      };
    };
  };
}

export interface SearchItem {
  type: 'constituency' | 'politician' | 'party' | 'minister' | 'department';
  id: string;
  label: string;
  sublabel: string;
  aliases: string;
}

export interface CoverageBundle {
  as_of_date: string;
  table_counts: Record<string, number>;
  items: { dataset: string; period: string; status: string; detail: string }[];
}

export interface TcpdWinnerProfile {
  ac_key: string;
  election_year: number;
  candidate_name: string;
  party_code: string;
  education: string | null;
  age: number | null;
  sex: string | null;
  turncoat_flag: number | null;
  no_terms: number | null;
  tcpd_pid: string | null;
  declared_assets_inr?: number | null;
  criminal_cases_count?: number | null;
  last_constituency_won?: string | null;
}

export interface DistrictDemoRow {
  district: string;
  code: string;
  formed: string;
  division: string;
  area_km2: number | null;
  population_2011: number | null;
  state_pop_share_pct: number | null;
  density_per_km2: number | null;
  urban_pct: number | null;
  literacy_pct: number | null;
  sex_ratio: number | null;
  tehsils: number | null;
  source_name: string;
  source_url: string;
}

export interface Fadnavis3FullBundle {
  source_name: string;
  source_url: string;
  total_ministers_tracked: number;
  ministers_by_district: { district: string; count: number; ministers: string[] }[];
  zero_minister_districts: string[];
  guardian_ministers: { district: string; minister: string; took_office: string; party: string | null }[];
  roster: { minister: string; portfolio: string; took_office: string; left_office: string | null; party: string }[];
}

export interface SugarEconomyBundle {
  source_name: string;
  source_url: string;
  retrieved_on: string;
  total_factories_parsed: number;
  unmatched_rows: number;
  by_district: { district: string; factories: number; total_tcd: number }[];
  time_series_years: string[];
  time_series_metrics: { metric: string; values: Record<string, number | string | null> }[];
  note: string;
}

export interface AffidavitsBundle {
  disclaimer: string;
  by_year: Record<string, {
    count: number;
    median_assets_cr: number | null;
    mean_assets_cr: number | null;
    pct_with_pending_cases: number;
    top_declared_assets: {
      election_year: number;
      ac_key: string;
      ac_name: string;
      district: string;
      candidate_name: string;
      party: string;
      declared_assets_inr: number | null;
      criminal_cases_count: number | null;
    }[];
  }>;
  records_2024: {
    ac_key: string;
    ac_name: string;
    district: string;
    region: string;
    candidate_name: string;
    party: string;
    declared_assets_inr: number | null;
    criminal_cases_count: number | null;
  }[];
}

export interface DataGapItem {
  layer: string;
  status: string;
  url: string;
  reason: string;
  what_it_unlocks: string;
}

export interface Bombay1957Bundle {
  bombay_elections: {
    year: number;
    total_candidates: number;
    constituencies: number;
    top_parties: { party: string; seats: number }[];
    note: string;
  }[];
  tcpd_ppi_maharashtra_parties: number;
  source_name: string;
  source_url: string;
}

export interface CabinetsTimelineBundle {
  source_name: string;
  source_url: string;
  ministries: {
    id: string;
    label: string;
    total_ministers: number;
    by_district: { district: string; count: number; ministers: string[] }[];
    zero_districts: string[];
  }[];
}

export interface AssetGrowthBundle {
  disclaimer: string;
  source_name: string;
  source_url: string;
  pairs: Record<
    string,
    {
      count: number;
      median_growth_pct: number | null;
      by_party: { party: string; count: number; median_growth_pct: number }[];
      top_growers: {
        constituency: string;
        candidate: string;
        party: string;
        assets_from_cr: number;
        assets_to_cr: number;
        growth_pct: number;
        pending_cases: number | null;
      }[];
    }
  >;
}

export interface DepositRow {
  year: number;
  total_candidates: number;
  forfeited: number;
  forfeited_pct: number;
}

export interface CensusPcaDistrict {
  district: string;
  census_2011_name: string;
  population: number;
  households: number;
  sc_count: number;
  sc_pct: number | null;
  st_count: number;
  st_pct: number | null;
  hindu_pct: number | null;
  muslim_pct: number | null;
  buddhist_pct: number | null;
  christian_pct: number | null;
  jain_pct: number | null;
  sikh_pct: number | null;
  literacy_total_pop_pct: number | null;
  cultivator_pct_workers: number | null;
  agri_labour_pct_workers: number | null;
  farm_worker_pct_workers: number | null;
  other_worker_pct_workers: number | null;
  lpg_png_hh_pct: number | null;
  electricity_hh_pct: number | null;
  internet_hh_pct: number | null;
  latrine_hh_pct: number | null;
  graduate_pct_pop: number | null;
  rural_hh_pct: number | null;
}

export interface CensusPcaBundle {
  source_name: string;
  source_url: string;
  mirror_url: string;
  note: string;
  state_totals: {
    population: number;
    sc_pct: number | null;
    st_pct: number | null;
    hindu_pct: number | null;
    muslim_pct: number | null;
    buddhist_pct: number | null;
    christian_pct: number | null;
    jain_pct: number | null;
    sikh_pct: number | null;
    cultivator_pct_workers: number | null;
    agri_labour_pct_workers: number | null;
    lpg_png_hh_pct: number | null;
    electricity_hh_pct: number | null;
    internet_hh_pct: number | null;
    latrine_hh_pct: number | null;
  };
  districts: CensusPcaDistrict[];
}

export interface ByElectionRow {
  result_id: number;
  election_year: number;
  election_month: number | null;
  election_type: string;
  ac_key: string;
  ac_name: string;
  district: string | null;
  region: string | null;
  reservation_status: string | null;
  winner_name: string;
  winner_party: string;
  winner_votes: number | null;
  winner_vote_pct: number | null;
  runnerup_name: string | null;
  runnerup_party: string | null;
  margin_votes: number | null;
  margin_pct: number | null;
  turnout_pct: number | null;
  n_candidates: number | null;
  source_name: string;
  source_url: string;
  contest_status?: string | null;
  contest_status_source_url?: string | null;
}

export interface DistrictMatrixRow {
  district: string;
  region: string;
  seats: number;
  mahayuti_seats: number;
  mahayuti_seat_share_pct: number;
  avg_turnout_pct: number;
  avg_margin_pct: number;
  avg_enp: number;
  n_affidavits: number | null;
  median_assets_cr: number | null;
  literacy_pct: number | null;
  urban_pct: number | null;
  sex_ratio: number | null;
  sc_pct: number | null;
  st_pct: number | null;
  muslim_pct: number | null;
  buddhist_pct: number | null;
  farm_worker_pct_workers: number | null;
  lpg_png_hh_pct: number | null;
  factories: number;
  total_tcd: number;
}

export interface DistrictMatrixBundle {
  level: string;
  period: string;
  disclaimer: string;
  sources: string;
  districts: DistrictMatrixRow[];
}

export interface AssetDistributionBundle {
  unit: string;
  period: string;
  sample_sizes: Record<string, number>;
  source: string;
  limitation: string;
  bins: {
    bin: string;
    n_2014: number;
    pct_2014: number;
    n_2019: number;
    pct_2019: number;
    n_2024: number;
    pct_2024: number;
  }[];
}

export interface StrongholdSeatRow {
  ac_key: string;
  ac_no: number;
  ac_name: string;
  district: string | null;
  region: string | null;
  p2009: string;
  p2014: string;
  p2019: string;
  p2024: string;
  flips: number;
  unique_parties: number;
}

export interface StrongholdsBundle {
  period: string;
  note: string;
  flip_distribution: { flips: number; seats: number }[];
  unique_party_distribution: { unique_parties: number; seats: number }[];
  stronghold_by_party: { party: string; seats: number }[];
  seats: StrongholdSeatRow[];
}

export interface MlaCareersBundle {
  source_name: string;
  source_url: string;
  note: string;
  incumbency_by_year: { year: number; recontesting: number; won: number; win_rate_pct: number }[];
  turncoat_summary: {
    same_party: { contested: number; won: number; win_rate_pct: number | null };
    turncoat: { contested: number; won: number; win_rate_pct: number | null };
  };
  turncoat_by_year: {
    year: number;
    same_party_pct: number;
    same_party_n: number;
    turncoat_pct: number;
    turncoat_n: number;
  }[];
  top_mlas: {
    pid: string;
    name: string;
    terms: number;
    latest_year: number;
    latest_party: string;
    latest_constituency: string;
    turncoat_latest: boolean;
  }[];
  professions: { n_coded: number; items: { profession: string; count: number; share_pct: number }[] };
  age_by_year: { year: number; n_winners: number; mean_age: number; median_age: number }[];
  seat_switchers_2019: { name: string; party: string; from_ac: string; to_ac: string; terms: number | null }[];
}

export interface ReservedSeatRow {
  year: number;
  total: number;
  house_size: number;
  seat_share_pct: number;
  INC: number;
  BJP: number;
  SHS: number;
  NCP: number;
  'SS-UBT': number;
  'NCP-SP': number;
  PWPI: number;
  JNP: number;
  OTH: number;
}

export interface ReservedSeatsBundle {
  source_name: string;
  source_url: string;
  census_2011_benchmarks: { SC: number; ST: number };
  note: string;
  series: {
    SC: ReservedSeatRow[];
    ST: ReservedSeatRow[];
  };
}

export interface DistrictCorrelationsBundle {
  level: string;
  disclaimer: string;
  pyei_status: string;
  correlations: {
    x_label: string;
    y_label: string;
    n_districts: number;
    pearson_r: number;
    p_value: number;
  }[];
}

export interface SwingExtremesBundle {
  [year: string]: {
    closest: {
      ac_key: string;
      ac_name: string;
      district: string | null;
      region: string | null;
      winner_name: string;
      winner_party: string;
      runnerup_party: string | null;
      margin_votes: number;
      margin_pct: number;
      winner_vote_pct: number | null;
    }[];
    biggest_swings: {
      ac_key: string;
      ac_name: string;
      district: string | null;
      region: string | null;
      winner_party_from: string | null;
      winner_party_to: string | null;
      nda_vote_pct_change_pp: number;
      upa_vote_pct_change_pp: number;
      margin_pct: number | null;
    }[];
  };
}
