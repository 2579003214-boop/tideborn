"""Cue sheet for TIDEBORN. All times use the film's clock, in seconds.
01 is a 43.2 second usable excerpt. Music edits reuse only that excerpt.
02 surf, 03 droplet, 04 immersion, 05 humpback, 06 breach, 07 air and glass.
"""
from stage import Board,WORK
import argparse
CONTACT=14.163
TOUCH=2.21
DIVE=18.35
def opening(b):
    play=b.put
    play('Moon, strings and bow',1,.133,
        [(0,17.1),(2.4,17.8),(4,18.9),(6.2,19.6),(8.35,19.3),(10.19,17.9),
         (12.63,17.4),(13.53,14.8),(14.094,.68),(14.84,.87),(16.92,5.6),
         (17.93,6.2),(18.34,2.8),(19.63,8.4),(21.68,7.38),(24.1,8.74),
         (26.2,8.31),(27.43,4.82),(29.15,6.381),(31.11,7.36),
         (32.93,9.41),(35.46,14.33),(37.57,16.4),(39.18,19.3),
         (40.94,19.76),(42.247,20.4),(43.39,17.81)],
         width=[(0,.733),(4.84,.69),(5.993,.446),(8.67,.435),(10.8,.778),(12.45,.413),(13.6,.46),(14.017,.759),(22,.735)],
         weight=[(0,.24),(4.9,.269),(6.31,.498),(8.83,.513),(11.1,.192),(15.6,.19),(22.7,.39),(33,.13),(43,.269)],
         fade=(.121,.461),hi=32.,track='music',send={'shell':-15.2,'chasm':-18.8},
         phases=[(1280,[(0,1),(11,1),(13.913,1.117),(16.44,.96),(18.165,.72),(18.374,.13),
                         (19.51,.411),(21.27,.83),(23.68,.934),(27.75,1),(31.63,.58),(35.31,.49),(38.66,.84)])])
    play('Waves under the moon',2,-.728,
        [(0,13.),(1.43,20.1),(4.241,22.9),(5.616,24.5),(6.487,18.6),
         (7.421,8.21),(8.762,9.41),(11.372,11.31),(12.832,17.64),(13.916,10.39),(14.662,12.71)],
         hi=57.,width=.82,fade=(1.84,1.57),track='water',send={'shell':-16.7})
    play('Headland swell',2,-7.184,[(0,2.58),(.553,11.1),(1.49,17.66),(3.61,19.31),(5.75,18.17),(7.644,12.91)],
         start=3.81,end=15.93,rate=.846,lo=1703,hi=61,width=.886,pan=-.22,flip=True,
         fade=(1.64,2.49),track='water')
    play('Release of the light',7,1.929,[(0,-16.7),(1.946,-9.04),(2.542,-14.42),(4.93,-22.39)],
         start=2.12,end=7.63,hit=3.764,rate=1.612,hi=1444,lo=12460,width=.94,pan=.067,
         fade=(.684,1.98),send={'sky':-11},track='seed')
    play('Distant wind rising to macro',7,6.501,[(3.3,-25.3),(5.89,-17.34),(6.459,-10.63),(6.826,-19.1)],
         start=.18,end=4.797,hit=1.36,rate=.881,lo=2210,hi=126,reverse=True,
         pan=[(2.72,.671),(6.4,.11),(7.2,-.188)],fade=(.82,.87),track='air',send={'sky':-17.1})
    play('A crystal against the lens',3,6.513,3.43,hit=TOUCH,start=.817,end=4.63,rate=1.643,hi=7323,
         pan=.064,width=.97,fade=(.44,.83),track='seed',send={'shell':-6.71})
    play('Shards from the bead',7,6.478,[(6.37,-20.81),(7.691,-15.71),(9.8,-17.32),
         (11.553,-19.71),(12.514,-15.87),(13.734,-24.)],
         start=4.42,end=13.267,rate=1.153,hi=2245,lo=14100,pan=[(6.56,-.226),(8.321,.293),(11.76,.153),(13.3,-.06)],
         width=.94,fade=(.78,1.53),track='seed',send={'shell':-11.3})
    play('Small bead meets large',3,8.892,.479,hit=TOUCH,start=.32,end=5.28,rate=1.329,hi=1621,lo=13920,
         fade=(.787,.39),width=.747,pan=.099,track='seed',send={'shell':-7.3},delay=[(.188,-14,True)])
    play('Orbit in the glass',3,11.087,-3.1,hit=2.26,start=1.911,end=4.574,reverse=True,
         rate=.9373,hi=1814,lo=5980,fade=(.633,.611),width=.31,pan=-.179,track='seed',send={'chasm':-6.7})
    play('Air draws back',6,13.91,[(10.3,-22.16),(12.424,-18.14),(13.87,-14.32),(14.39,-22.16)],
         start=3.68,end=7.879,hit=4.23,rate=1.031,reverse=True,hi=213,lo=2784,width=.717,
         fade=(1.127,.44),pan=.11,track='air',send={'shell':-14.51})
    play('Contact',3,CONTACT,5.891,start=.889,hit=TOUCH,end=6.6,rate=.867,
         width=.717,fade=(.84,1.016),track='water',send={'shell':-6.17,'chasm':-11.81},
         delay=[(.113,-16.87,True),(.588,-22.3,False)])
    play('Weight of the droplet',4,CONTACT,.731,start=.473,end=2.374,hit=1.369,
         rate=.651,lo=1408,hi=53,fade=(.94,.64),track='water',send={'chasm':-12.16})
    play('Rising spray',6,CONTACT+.053,[(13.221,-27.),(14.201,-23.04),(14.937,-14.63),
         (15.839,-14.48),(16.582,-17.74),(17.781,-24.1)],start=1.26,end=9.411,hit=2.99,
         rate=1.732,hi=1126,lo=13610,width=1.18,pan=.041,fade=(.79,1.26),track='water',send={'shell':-13.12})
    play('The lip flashes',7,15.476,[(14.05,-18.81),(15.017,-11.17),(15.827,-9.14),(16.833,-15.61),(17.46,-23.)],
         start=5.4,end=11.573,hit=7.633,rate=1.714,hi=3811,lo=15104,fade=(.89,1.3),
         width=.87,pan=[(14.31,.53),(15.862,-.011),(17.09,-.511)],track='seed',send={'chasm':-13.12})
    play('Glittering mist',2,15.942,23.71,start=6.431,end=12.96,hit=9.68,
         rate=1.766,hi=1432,pan=-.37,fade=(.963,1.376),track='water')
    play('Plunge into light',4,DIVE,[(16.285,-4.3),(17.731,2.1),(18.38,6.86),(18.99,6.167),
         (20.361,8.02),(21.789,6.17),(22.64,6.82),(23.518,7.561),(25.587,8.2),(27.632,6.93),(30.163,8.14)],
         start=0,end=14.,hit=1.37,hi=34,lo=8340,weight=.078,width=.74,
         pan=[(16.67,.067),(18.91,.249),(20.103,.102),(21.37,-.12),(23.63,.107)],
         fade=(.89,2.59),track='water',send={'chasm':-13.87})
    play('Closing pupil of the water',3,18.297,5.34,start=1.34,end=4.69,hit=2.326,rate=.647,
         reverse=True,hi=97,lo=4350,pan=.113,width=.651,fade=(1.23,.947),track='water',send={'chasm':-7.672})
    play('Jet recoil',6,18.391,-6.52,start=2.29,end=5.916,hit=2.97,rate=.6571,hi=34,lo=334,
         width=.83,fade=(.9,3.14),track='depth',send={'chasm':-15.29})

def under(b):
    play=b.put
    play('Pressure',4,22.6,[(21.5,8.3),(24.68,10.7),(29.417,10.164),(32.031,11.42),(34.211,12.24)],
         start=5.911,end=13.951,rate=.591,hi=36,lo=824,pan=-.117,width=.53,
         fade=(2.31,2.041),track='depth',send={'chasm':-16.})
    play('The bell garden',7,22.32,[(22.32,-15.3),(23.916,-10.92),(25.141,-13.4),(26.891,-8.39),(27.713,-21.31)],
         start=5.18,end=10.78,rate=.997,hi=1931,lo=9766,width=.98,pan=[(22,.435),(25.2,-.139),(27.6,-.437)],
         fade=(1.64,1.16),track='seed',send={'chasm':-11.6})
    play('Vanishing bead',3,23.414,-7.377,hit=TOUCH,start=1.844,end=4.817,rate=1.498,hi=1108,lo=7981,
         pan=-.43,width=.4,fade=(.26,.916),track='seed',send={'chasm':-1.7})
    play('The bells answer',3,26.331,-12.341,hit=2.471,start=2.243,end=5.972,rate=.616,hi=1184,lo=3171,
         reverse=True,pan=.398,width=.678,fade=(1.343,.397),track='seed',send={'sky':4.7})
    play('Water displaced by the turn',6,27.683,-10.073,start=3.116,end=7.813,hit=3.731,
         rate=.794,reverse=True,hi=132,lo=1731,fade=(2.41,1.713),width=.96,
         pan=[(24.6,-.627),(27.48,-.071),(28.41,.753)],track='water',send={'chasm':-17.12})
    play('Silver shoal',4,27.637,[(27.,-2.8),(28.1,2.17),(29.614,1.49),(31.92,-.57)],
         start=1.32,end=6.481,rate=1.329,flip=True,hi=819,lo=4070,width=.93,
         pan=[(27.37,.682),(28.319,.139),(29.739,-.624),(31.18,.157)],fade=(.69,1.561),
         track='water',send={'shell':-16.487})
    play('Entrance to the canyon',7,31.79,-12.53,start=.719,end=4.427,hit=3.77,
         rate=.763,hi=57,lo=683,fade=(1.751,.87),pan=.376,width=.63,track='air',send={'chasm':-8.})
    play('Long sea',4,30.39,[(30.39,3.),(32.764,10.2),(35.141,13.57),(37.519,10.3),(40.173,7.23),(43.11,9.)],
         start=6.791,end=13.986,rate=.4577,reverse=True,hi=32,lo=680,fade=(3.121,3.962),width=.541,track='depth')
    play('The first distant answer',5,35.658,9.133,start=8.975,end=16.43,hit=13.263,rate=.811,
         hi=82,lo=2027,width=.57,pan=.157,fade=(2.63,1.844),track='song',send={'chasm':-7.3})
    play('Before the eye',7,35.499,[(35.4,-19.7),(37.5,-13.6),(39.697,-13.7),(40.811,-11.9),(41.376,-14.63)],
         start=4.77,end=11.36,rate=1.11,hi=3385,lo=11083,width=1.,
         pan=[(36,.49),(38.17,.179),(39.872,.281),(40.974,0)],fade=(1.681,.533),track='seed',send={'chasm':-12.082})
    play('Luminous pupil',3,41.086,2.961,start=.894,end=5.23,hit=2.26,rate=.791,
         hi=1026,lo=4716,width=.742,fade=(.721,1.02),track='seed',send={'sky':-2.48})
    play('Pulse behind the iris',6,41.119,-8.8,start=1.42,end=4.3,hit=2.962,
         rate=.724,hi=34,lo=223,fade=(1.719,1.516),track='depth',send={'chasm':-12.13})
    play('Whale wakes',5,40.483,[(40.41,-6.77),(42.643,-3.86),(43.767,-2.627),(45.87,-.491),(47.581,-2.2),
        (49.673,2.241),(52.411,8.07),(54.91,8.917),(58.1,5.46)],start=0,end=17.896,
         hi=51,lo=6794,width=.737,pan=[(42.1,-.093),(45.51,-.064),(48.363,.18),(51.41,.266),(55.6,.07)],
         fade=(1.81,1.56),track='song',send={'chasm':-10.42,'sky':-17.21},
         delay=[(.551,-15.812,True),(1.641,-21.642,True)])
    play('Chart of the sea',7,44.471,[(41.,-24.3),(43.9,-13.47),(44.861,-11.63),
         (46.737,-10.47),(48.51,-9.482),(49.383,-16.711),(50.96,-17.88)],
         start=.81,end=12.863,hit=4.67,rate=1.083,hi=1701,lo=14362,width=.997,
         pan=[(42.44,-.11),(44.53,.264),(46.17,-.341),(48.98,.36)],fade=(2.084,2.14),track='air',
         send={'sky':-13.4,'shell':-14.6})

def travel(b):
    play=b.put
    # Return the suspended end of the phrase first. Enlarge the space
    # between plucks as the whale moves from a very close shot to open sea.
    play('The light unfolds',1,49.112,
         [(46.,-18.1),(47.583,-2.14),(48.476,3.2),(49.283,9.33),(52.44,8.84),
          (54.652,12.571),(56.42,13.26),(57.182,12.47),(58.184,15.4),(60.16,12.27),(61.45,3.0)],
         start=25.917,end=33.643,hit=27.156,rate=.4716,pitch=1.,mode='wash',
         fade=(2.121,2.916),hi=72.6,lo=6123.,width=.713,weight=.293,track='music',
         send={'chasm':-11.276,'sky':-17.1})
    play('Bow coming from the deep',1,49.10,
         [(46.1,2.21),(47.39,13.24),(49.1,18.21),(50.36,16.76),(52.6,14.12),(55.9,8.2)],
         start=37.61,end=43.18,hit=41.54,reverse=True,rate=.618,pitch=.5,
         fade=(2.482,2.457),hi=56,lo=1880,width=.57,weight=.239,track='music',send={'chasm':-13.32})
    play('Piano at a distance',1,54.709,[(53.5,12.86),(54.83,15.12),(57.58,14.42),(60.21,10.6),(62.1,4.2)],
         start=0,end=5.576,hit=.19,rate=.691,pitch=1,fade=(.157,2.48),hi=248,lo=4650,width=.688,weight=.381,
         track='music',send={'sky':-6.23,'chasm':-14.12})
    play('Head rising',6,49.248,-11.27,hit=2.997,start=.893,end=6.32,rate=.517,
         fade=(3.686,4.346),hi=42.,lo=173.,width=.577,pan=-.074,track='depth',send={'chasm':-13.64})
    play('Flow around the body',4,47.81,[(47.4,5.29),(49.93,11.29),(53.89,10.5),(57.38,12.14),(60.26,9.05)],
         start=6.11,end=13.841,rate=.638,hi=37,lo=791,pan=.118,width=.687,fade=(2.276,2.21),track='water')
    play('Rising bubbles',4,50.519,3.278,start=1.871,end=5.648,rate=.919,
         hi=761,lo=2856,width=.83,pan=[(50.75,.62),(53.436,-.17),(54.439,-.636)],
         fade=(1.132,1.223),track='water',send={'shell':-16.45})
    play('The near wing',6,53.959,-11.694,start=3.331,end=7.314,hit=3.386,rate=.957,reverse=True,
         hi=124,lo=597,fade=(2.661,.628),width=.83,pan=[(51.88,.035),(54.148,-.672)],track='water')
    play('A far reply',5,58.141,6.938,start=9.527,end=16.31,hit=13.148,rate=.641,
         hi=104,lo=2411,width=.636,pan=-.311,fade=(2.037,2.641),track='song',
         send={'chasm':-9.741,'sky':-11.278},delay=[(.946,-13.063,True)])
    play('Edge of light',7,53.76,[(53.74,-14.),(55.21,-7.49),(57.276,-12.57),(60.012,-15.344)],
         start=4.587,end=11.316,rate=.871,hi=1287,lo=11461,width=.9,fade=(2.765,2.69),track='seed',
         send={'sky':-6.354})
    # Transpose the rhythm up a fifth as the camera goes below the fin.
    play('Rising current',1,61.229,
         [(59.,-4.26),(60.981,1.124),(61.918,2.451),(63.719,6.32),(65.716,9.107),
          (66.627,7.17),(68.814,8.551),(70.376,10.764),(72.721,7.712),
          (74.338,8.58),(76.731,12.1),(77.428,8.41),(77.891,-8.7)],
         start=12.868,end=33.534,hit=14.03,rate=1.129,pitch=1.498307,
         hi=62,lo=10511,width=.716,weight=.34,fade=(.921,.951),track='music',
         send={'shell':-13.9,'chasm':-17.82})
    play('Low reflection',1,61.224,[(59.9,-9.28),(61.31,-4.616),(64.539,3.49),(66.9,1.71),
         (70.24,4.34),(72.5,5.042),(75.3,6.92),(77.06,8.33),(77.6,-19.047)],
         start=12.41,end=33.084,hit=14.03,rate=1.129,pitch=.7491535,
         hi=39,lo=226,width=.31,weight=.46,fade=(1.3,1.27),track='music',send={'chasm':-16.9})
    play('Suspended bow',1,73.381,[(62.3,4.76),(66.89,14.37),(70.016,18.683),(72.611,20.161),
         (74.38,19.926),(76.689,22.141),(77.42,18.44),(77.895,-1.37)],
         start=36.014,end=43.18,hit=40.876,rate=.4444,pitch=1.,mode='wash',hi=83,
         width=.774,weight=.24,fade=(2.896,.917),track='music',send={'sky':-14.813})
    play('Under the great fin',6,61.414,[(58.43,-13.),(60.941,-9.4),(61.934,-8.513),(65.49,-12.63)],
         hit=2.791,start=1.291,end=7.41,rate=.614,lo=726,hi=37,
         pan=[(59.91,.371),(61.338,.263),(63.719,-.625)],width=.734,
         fade=(2.657,2.878),track='depth',send={'chasm':-12.5})
    play('Flicker of fins',4,60.644,5.36,start=1.132,end=6.153,rate=1.716,reverse=True,
         hi=746,lo=5404,width=1.02,pan=[(60.612,.631),(62.186,.261),(63.55,-.682)],
         fade=(.888,.573),track='water',send={'shell':-13.9})
    play('Gust behind the fin',6,65.856,-12.04,start=3.51,end=8.473,hit=3.71,rate=1.182,reverse=True,
         hi=136,lo=1893,width=.723,pan=[(62.,-.6),(64.9,-.021),(66.16,.61)],
         fade=(1.914,.765),track='water',send={'chasm':-14.33})
    play('Deep reply with the turn',5,67.224,
         [(62.4,-15.11),(64.12,-10.615),(66.73,-8.317),(68.927,-7.134),(71.75,-6.718),(73.8,-9.231)],
         start=.521,end=9.423,hit=3.55,rate=.762,reverse=False,
         hi=42,lo=1681,width=.681,pan=.123,fade=(3.197,2.147),track='song',send={'chasm':-9.918})
    play('Run for the ceiling',4,66.27,[(66.27,6.31),(71.1,9.731),(73.23,12.264),(75.11,11.72),(77.09,9.642)],
         start=1.618,end=13.96,rate=1.084,reverse=True,hi=48.,lo=2460,width=.731,flip=True,
         fade=(2.511,.667),track='water',send={'shell':-14.2})
    play('Inside the last wave',6,77.398,[(68.77,-14.2),(72.67,-12.3),(75.301,-8.9),(77.3,-9.981)],
         start=2.96,end=9.418,hit=3.32,rate=.694,reverse=True,hi=64,lo=1372,width=.82,
         fade=(3.147,.513),pan=.11,track='water',send={'chasm':-14.768})
    play('Silver overhead',7,76.681,-10.204,start=1.47,end=11.61,hit=3.79,reverse=True,
         rate=1.831,hi=1562,lo=10237,width=.814,fade=(2.018,.567),track='air',send={'sky':-16.})

def sky(b):
    play=b.put
    # The leading edge of the nose meets the sea at 78.25. The shoulders,
    # left flipper and tail throw separate sheets after that initial impact.
    play('The sea opens',6,78.259,
         [(75.136,-17.9),(77.678,-24.67),(78.19,-2.63),(78.396,-1.742),
          (79.484,-2.273),(81.147,.477),(82.706,4.137),(84.271,9.692),(86.38,12.23),
          (88.737,13.2),(91.784,6.15)],start=.113,end=16.573,hit=2.978,fade=(2.373,2.96),
         hi=36,lo=18219,width=.914,pan=[(78.25,-.128),(79.8,.043),(82.279,.191),(86.88,.37)],
         track='water',send={'sky':-13.91,'shell':-16.88})
    play('Kelvin wake',6,78.271,[(76.48,-20.12),(78.247,-9.517),(79.263,-10.628),
          (80.522,-11.3),(84.68,-12.49)],start=2.29,end=6.926,hit=2.977,rate=.59,
          hi=36,lo=397,width=.663,pan=-.013,fade=(1.112,2.84),track='depth',send={'sky':-14.01})
    play('The falling curtain',6,80.237,
         [(79.3,-16.72),(80.264,-9.297),(81.313,-12.362),(83.62,-9.275),(86.2,-6.417)],
         start=2.237,end=9.091,hit=3.07,rate=.817,flip=True,hi=239,lo=8201,width=.96,
         pan=[(79.621,.637),(80.847,.212),(82.196,-.579),(83.42,-.712)],fade=(1.146,2.62),
         track='water',send={'sky':-15.19})
    play('Fluke spray',6,82.082,-10.41,start=3.213,end=8.301,hit=3.874,rate=1.548,
         hi=2331,lo=15318,width=1.04,pan=-.49,fade=(.54,1.081),track='water',send={'shell':-10.726})
    play('Weightless droplets',2,83.27,[(81.65,14.61),(83.07,18.98),(84.35,16.653),(86.9,12.11)],
         start=7.722,end=15.73,hit=10.371,rate=1.331,
         hi=799,lo=11334,pan=-.32,width=1.,fade=(1.179,2.87),track='water')
    play('Bow wave',6,78.277,-9.173,start=2.45,end=5.791,rate=1.512,hit=2.98,
         hi=172,lo=8119,width=.96,pan=.041,fade=(.283,1.32),track='water',send={'sky':-10.203})
    # Only the original excerpt is used, in increasing spatial perspectives.
    play('Out of the water',1,78.281,
         [(76.8,-15.),(77.99,-7.9),(78.313,.44),(79.14,1.731),(81.715,4.14),
          (83.841,8.149),(85.83,11.214),(88.038,10.421),(90.4,7.42)],
         start=13.418,end=20.84,hit=14.043,rate=.5495,pitch=1.,mode='wash',width=.734,
         weight=.341,hi=52.,lo=9438.,fade=(1.137,2.815),track='music',
         send={'sky':-12.13,'shell':-14.3})
    play('Looking back at the water',5,82.738,
         [(79.621,-.62),(81.963,4.157),(83.72,9.682),(86.127,2.369)],
         start=9.221,end=16.048,hit=13.018,rate=.861,hi=140,lo=5410,width=.746,pan=-.16,
         fade=(1.5,1.836),track='song',send={'sky':-9.739})
    play('Crossing into sky',7,83.838,
         [(79.7,-17.64),(81.28,-10.148),(83.621,-6.178),(84.748,-9.126),
          (87.46,-11.274),(90.337,-10.227),(92.1,-15.1)],
         start=.19,end=12.381,hit=3.733,rate=.898,hi=86,lo=15264,width=.916,
         fade=(2.797,2.68),pan=[(80.,-.267),(83.33,-.043),(86.6,.246),(89.07,.414)],track='air',
         send={'sky':-14.083})
    play('Gliding over the eclipse',1,83.947,
         [(80.117,8.027),(82.13,15.847),(83.913,20.24),(85.86,20.031),(88.34,20.91),
          (90.321,21.391),(91.867,22.4),(93.132,18.21),(94.67,11.0)],
         start=36.643,end=43.2,hit=38.612,rate=.437,pitch=1.,mode='wash',
         width=.741,weight=.29,fade=(3.811,1.376),hi=96,lo=14873,
         track='music',send={'sky':-10.57,'chasm':-14.3})
    play('A distant echo of the piano',1,85.336,
         [(83.72,10.46),(85.22,16.41),(87.23,15.21),(88.217,17.613),(90.071,14.77)],
         start=9.397,end=13.918,hit=10.952,rate=.564,pitch=1.,hi=238,lo=11104,
         width=.791,weight=.17,pan=.059,fade=(1.425,2.17),track='music',send={'sky':-8.418})
    play('Rim passes into sunlight',1,87.439,
         [(83.4,-8.413),(85.41,4.163),(87.19,8.364),(89.239,10.2),(90.91,8.41),
          (92.127,5.86),(94.226,6.1),(96.263,2.017)],
         start=26.36,end=33.66,hit=27.11,rate=.607,pitch=.7491535,mode='wash',
         hi=54,lo=4117,width=.68,weight=.325,fade=(2.931,4.182),
         track='music',send={'sky':-13.921})
    play('The sky breathes in',6,91.588,-13.726,start=3.398,end=8.627,hit=3.836,reverse=True,
         rate=.937,lo=676,hi=56,pan=.247,width=.77,fade=(3.826,.83),track='air',send={'sky':-11.11})
    play('Star to feather',7,91.887,
         [(87.28,-17.517),(90.327,-10.23),(91.805,-6.223),(92.861,-6.783),
          (94.57,-6.187),(96.641,-8.17),(98.918,-13.8)],
         start=.61,end=13.717,hit=4.07,rate=1.029,hi=178,lo=16104,width=1.077,
         fade=(2.984,1.667),pan=[(89.77,.076),(91.521,.163),(93.426,-.143),(95.76,.207),(98.54,-.17)],
         track='air',send={'sky':-9.81,'shell':-13.482})
    play('The last call',5,95.782,[(91.327,6.282),(93.321,10.487),(95.074,13.227),(97.22,10.31),(98.677,5.43)],
         start=8.347,end=16.618,hit=13.131,rate=1.061,hi=157,lo=5176,width=.812,
         pan=[(91.3,-.14),(95.12,.228),(98.9,.47)],fade=(2.123,2.564),
         track='song',send={'sky':-6.714},delay=[(1.411,-12.977,True)])
    play('Returning light',7,98.891,-6.157,start=2.86,end=9.532,hit=3.754,rate=1.446,reverse=True,
         hi=719,lo=9621,pan=.213,width=.71,fade=(2.511,.833),track='seed',send={'sky':-14.18})

def coda(b):
    play=b.put
    # The reprise has a different key, colour and orientation. Leave
    # enough time after the final note to hear the shore settle.
    tempo=.9641
    ripple=99.292+(7.88-.19)/tempo
    play('The shore at dawn',2,97.649,[(97.027,14.121),(99.122,20.843),(101.837,22.539),
         (104.354,20.824),(106.642,15.236),(108.216,10.07),(110.411,14.124),(113.041,10.15)],
         start=.072,end=15.946,rate=1.031,hi=52,lo=12001,fade=(2.64,3.571),pan=.146,width=.81,
         track='water',send={'shell':-16.117})
    play('Dawn swell from the west',2,99.446,
         [(98.93,11.316),(100.846,19.01),(103.352,17.096),(105.412,18.627),(106.716,14.341)],
         start=8.187,end=15.947,rate=.822,hi=64,lo=1673,width=.84,pan=-.393,flip=True,
         fade=(2.307,2.011),track='water',send={'shell':-14.96})
    play('The piano returns',1,99.292,
         [(98.7,15.4),(99.288,17.719),(101.039,19.165),(103.554,19.581),
          (105.321,20.154),(107.29,17.65),(109.742,16.616),(111.621,17.241),(113.43,13.57)],
         start=0,end=13.951,hit=.19,rate=tempo,pitch=.7491535,hi=76,lo=11071,
         width=[(98.8,.611),(100.7,.524),(105.47,.433),(107.96,.438),(110.24,.577),(111.46,.341),(112.85,.295)],
         weight=.467,fade=(.136,.814),flip=True,track='music',
         send={'shell':-11.41,'sky':-9.614})
    play('Last feather',7,104.313,-10.774,start=6.296,end=11.812,hit=8.71,rate=1.297,
         hi=2388,lo=15211,pan=[(102.19,.49),(104.28,.137),(106.93,.034)],width=.776,fade=(1.18,1.685),
         track='air',send={'sky':-12.41})
    play('The last drop',3,ripple,3.987,start=.39,end=8.712,hit=TOUCH,rate=1.09,
         width=.691,hi=73,lo=11513,fade=(1.4,3.148),track='water',send={'sky':-8.07,'shell':-8.612})
    play('Circles on the surface',4,ripple+.093,-4.881,hit=1.382,start=.542,end=2.997,rate=.714,
         hi=47,lo=831,fade=(.988,2.171),width=.497,track='water',send={'chasm':-8.427})
    play('The sea remains',2,106.437,[(106.43,10.39),(109.131,16.75),(111.276,18.249),(114.94,13.922)],
         start=1.188,end=8.894,rate=.746,hi=73,lo=4211,width=.878,pan=-.137,
         fade=(2.746,3.125),track='water')

def compose(duration=116):
    b=Board(duration)
    opening(b)
    under(b)
    travel(b)
    sky(b)
    coda(b)
    return b

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--duration',type=float,default=116)
    parser.add_argument('--name',default='mix')
    parser.add_argument('--gain',type=float,default=4.56)
    args=parser.parse_args()
    b=compose(args.duration)
    b.export(WORK/(args.name+'.wav'),boost=args.gain,debug=True)
